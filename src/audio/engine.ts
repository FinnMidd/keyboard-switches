import type { Layout } from '../data/layout';
import type { SoundBank } from './bank';
import { keyPans, keyVoice, nextSample, varyPress, type Voice } from './variation';

/** Longest wait, in ms, for audio to start before a queued sound is too stale to play. */
const FRESH_FOR = 150;
const HEADROOM = 0.5;
const TONE_FREQUENCY = 2200;
const BODY_FREQUENCY = 280;
/** Seconds after the knock that each end of the stabiliser wire ticks. */
const RATTLE_TICKS = [0.007, 0.016];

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
  private output: GainNode | undefined;
  private volume = 1;
  private bank: SoundBank | undefined;
  private readonly voices: Map<string, Voice>;
  private readonly pans: Map<string, number>;
  private readonly lastPlayed = new Map<keyof SoundBank, number>();

  constructor(layout: Layout) {
    this.voices = new Map(layout.keys.map((key) => [key.code, keyVoice(key)]));
    this.pans = keyPans(layout);
  }

  setBank(bank: SoundBank): void {
    this.bank = bank;
  }

  /** Takes 0 to 1. Squared, because loudness is not heard in a straight line. */
  setVolume(volume: number): void {
    this.volume = volume ** 2;
    if (this.context && this.output) {
      this.output.gain.setTargetAtTime(this.inputGain(), this.context.currentTime, 0.01);
    }
  }

  /** Browsers only allow sound after a user action, so call this from one. */
  unlock(): void {
    if (!this.context) {
      const context = new AudioContext({ latencyHint: 'interactive' });
      const limiter = createSoftLimiter(context);
      const input = context.createGain();
      input.gain.value = this.inputGain();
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

  /** The limiter's curve covers inputs up to 4, so scale down to fit its -1 to 1 range. */
  private inputGain(): number {
    return (HEADROOM / 4) * this.volume;
  }

  private play(part: 'press' | 'release', code: string): void {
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

  private start(part: 'press' | 'release', code: string): void {
    const { context, output } = this;
    const base = this.voices.get(code);
    if (!context || !output || !base) return;
    const voice = varyPress(base);

    const pan = context.createStereoPanner();
    pan.pan.value = this.pans.get(code) ?? 0;
    pan.connect(output);

    const tone = context.createBiquadFilter();
    tone.type = 'highshelf';
    tone.frequency.value = TONE_FREQUENCY;
    tone.gain.value = voice.tone;
    const knock = context.createGain();
    knock.gain.value = voice.gain;
    tone.connect(knock).connect(pan);
    if (voice.body > 0) {
      const body = context.createBiquadFilter();
      body.type = 'lowshelf';
      body.frequency.value = BODY_FREQUENCY;
      body.gain.value = voice.body;
      body.connect(tone);
      this.startSample(part, body, voice.rate);
    } else {
      this.startSample(part, tone, voice.rate);
    }

    if (voice.rattle > 0) {
      const rattle = context.createGain();
      rattle.gain.value = voice.rattle * (part === 'press' ? 1 : 0.6);
      rattle.connect(pan);
      for (const delay of RATTLE_TICKS) this.startSample('rattle', rattle, 1, delay * (0.8 + Math.random() * 0.4));
    }
  }

  private startSample(part: keyof SoundBank, destination: AudioNode, rate: number, delay = 0): void {
    const buffers = this.bank?.[part];
    if (!this.context || !buffers?.length) return;
    const index = nextSample(buffers.length, this.lastPlayed.get(part) ?? -1);
    this.lastPlayed.set(part, index);
    const source = this.context.createBufferSource();
    source.buffer = buffers[index]!;
    source.playbackRate.value = rate;
    source.connect(destination);
    source.start(delay ? this.context.currentTime + delay : 0);
  }
}
