/** A short knock, built from filtered noise and a few quickly fading resonances. */
export interface ImpactSound {
  level: number;
  noise: { cutoff: number; decay: number; gain: number };
  /** Resonances of the cap, plate and case: frequency in Hz, decay in ms, relative loudness. */
  modes: [frequency: number, decay: number, gain: number][];
  /** The softer, darker sound that lingers in the case. */
  tail: { cutoff: number; decay: number; gain: number };
}

export const SAMPLE_RATE = 48000;

const ATTACK = 0.0003;
const CONTACT = 0.0007;
const FADE_OUT = 0.006;

/** Small seeded generator, so the same seed always gives the same sound. */
export function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function scaleToPeak(samples: Float32Array, peak: number): void {
  let max = 0;
  for (const s of samples) max = Math.max(max, Math.abs(s));
  if (max > 0) for (let i = 0; i < samples.length; i++) samples[i]! *= peak / max;
}

function noiseBurst(length: number, cutoff: number, decay: number, random: () => number): Float32Array {
  const out = new Float32Array(length);
  const smooth = 1 - Math.exp((-2 * Math.PI * cutoff) / SAMPLE_RATE);
  const rumble = 1 - Math.exp((-2 * Math.PI * 110) / SAMPLE_RATE);
  let a = 0;
  let b = 0;
  let low = 0;
  for (let i = 0; i < length; i++) {
    const t = i / SAMPLE_RATE;
    const envelope = Math.min(1, t / ATTACK) * Math.exp((-t * 1000) / decay);
    a += smooth * ((random() * 2 - 1) * envelope - a);
    b += smooth * (a - b);
    low += rumble * (b - low);
    out[i] = b - low;
  }
  return out;
}

/** Rings a resonator with a rough contact rather than a clean pulse, so it knocks instead of beeping. */
function resonance(length: number, frequency: number, decay: number, contact: Float32Array): Float32Array {
  const out = new Float32Array(length);
  const radius = Math.exp(-1000 / (decay * SAMPLE_RATE));
  const feedback = 2 * radius * Math.cos((2 * Math.PI * frequency) / SAMPLE_RATE);
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < length; i++) {
    const y = (contact[i] ?? 0) + feedback * y1 - radius * radius * y2;
    y2 = y1;
    y1 = y;
    out[i] = y;
  }
  return out;
}

export function renderImpact(sound: ImpactSound, seed: number): Float32Array<ArrayBuffer> {
  const random = createRandom(seed);
  const vary = (amount: number) => 1 + (random() * 2 - 1) * amount;
  const slowest = Math.max(sound.noise.decay, sound.tail.decay, ...sound.modes.map(([, decay]) => decay));
  const length = Math.ceil(((slowest * 7) / 1000) * SAMPLE_RATE);
  const out = new Float32Array(length);
  const mix = (layer: Float32Array, gain: number) => {
    scaleToPeak(layer, gain);
    for (let i = 0; i < length; i++) out[i]! += layer[i]!;
  };

  const contact = new Float32Array(Math.ceil(CONTACT * 4 * SAMPLE_RATE));
  for (let i = 0; i < contact.length; i++) {
    const t = i / SAMPLE_RATE;
    const pulse = t < CONTACT ? Math.sin((Math.PI * t) / CONTACT) : 0;
    contact[i] = pulse * 0.6 + (random() * 2 - 1) * Math.exp(-t / CONTACT) * 0.4;
  }

  for (const [frequency, decay, gain] of sound.modes) {
    mix(resonance(length, frequency * vary(0.012), decay * vary(0.1), contact), gain * vary(0.15));
  }
  mix(noiseBurst(length, sound.noise.cutoff * vary(0.06), sound.noise.decay, random), sound.noise.gain);
  mix(noiseBurst(length, sound.tail.cutoff, sound.tail.decay, random), sound.tail.gain);

  const fade = Math.floor(FADE_OUT * SAMPLE_RATE);
  for (let i = 0; i < fade; i++) out[length - 1 - i]! *= i / fade;
  scaleToPeak(out, sound.level * vary(0.05));
  return out;
}
