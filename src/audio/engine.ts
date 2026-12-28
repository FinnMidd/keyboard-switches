import type { Layout } from '../data/layout';
import type { SoundBank } from './bank';
import { keyPans, keyVoice, nextSample, varyPress, type Voice } from './variation';

/** Longest wait, in ms, for audio to start before a queued sound is too stale to play. */
const FRESH_FOR = 150;
const HEADROOM = 0.5;
const TONE_FREQUENCY = 2200;

/** Leaves quiet sounds untouched and rounds off peaks, with none of a compressor's delay. */
function createSoftLimiter(context: AudioContext): WaveShaperNode {
  const knee = 0.7;
  const curve = new Float32Array(4097);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    const size = Math.abs(x) * 4;
    const shaped = size <= knee ? size : knee + (1 - knee) * Math.tanh((size - knee) / (1 - knee));
    curve[i] = Math.sign(x) * shaped * 0.98;
  }
  const shaper = context.createWaveShaper();
  shaper.curve = curve;
  return shaper;
}

export class SoundEngine {
  private context: AudioContext | undefined;
  private output: AudioNode | undefined;
  private bank: SoundBank | undefined;
  private readonly voices: Map<string, Voice>;
  private readonly pans: Map<string, number>;
  private readonly lastPlayed = new Map<keyof SoundBank, number>();

  constructor(layout: Layout) {
    this.voices = new Map(layout.keys.map((key) => [key.code, keyVoice(key.code)]));
    this.pans = keyPans(layout);
  }

  setBank(bank: SoundBank): void {
    this.bank = bank;
  }

  /** Browsers only allow sound after a user action, so call this from one. */
  unlock(): void {
    if (!this.context) {
      const context = new AudioContext({ latencyHint: 'interactive' });
      const limiter = createSoftLimiter(context);
      const input = context.createGain();
      // The limiter's curve covers inputs up to 4, so scale down to fit its -1 to 1 range.
      input.gain.value = HEADROOM / 4;
      input.connect(limiter).connect(context.destination);
      this.context = context;
      this.output = input;
    }
    if (this.context.state !== 'running') void this.context.resume();
  }

  press(code: string): void {
    this.play('press', code);
  }

  release(code: string): void {
    this.play('release', code);
  }

  private play(part: keyof SoundBank, code: string): void {
    const context = this.context;
    if (!context) return;
    if (context.state !== 'running') {
      const asked = performance.now();
      void context.resume().then(() => {
        if (performance.now() - asked < FRESH_FOR) this.start(part, code);
      });
      return;
    }
    this.start(part, code);
  }

  private start(part: keyof SoundBank, code: string): void {
    const { context, output } = this;
    const buffers = this.bank?.[part];
    const base = this.voices.get(code);
    if (!context || !output || !buffers?.length || !base) return;

    const index = nextSample(buffers.length, this.lastPlayed.get(part) ?? -1);
    this.lastPlayed.set(part, index);
    const voice = varyPress(base);

    const source = context.createBufferSource();
    source.buffer = buffers[index]!;
    source.playbackRate.value = voice.rate;
    const tone = context.createBiquadFilter();
    tone.type = 'highshelf';
    tone.frequency.value = TONE_FREQUENCY;
    tone.gain.value = voice.tone;
    const gain = context.createGain();
    gain.gain.value = voice.gain;
    const pan = context.createStereoPanner();
    pan.pan.value = this.pans.get(code) ?? 0;
    source.connect(tone).connect(gain).connect(pan).connect(output);
    source.start();
  }
}
