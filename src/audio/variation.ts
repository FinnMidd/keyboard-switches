import type { KeyDef, Layout } from '../data/layout';
import { createRandom } from './synth';

/** Adjustments applied to a switch's basic sound when it plays. */
export interface Voice {
  /** Playback speed: 1 is unchanged, higher is higher pitched. */
  rate: number;
  gain: number;
  /** Treble boost or cut in decibels. */
  tone: number;
  /** Bass boost in decibels. */
  body: number;
  /** Loudness of the stabiliser rattle, 0 for keys without one. */
  rattle: number;
}

const KEY_SPREAD = { rate: 0.02, gain: 0.09, tone: 2.2 };
const PRESS_SPREAD = { rate: 0.005, gain: 0.04, tone: 0.5 };
const PAN_WIDTH = 0.35;

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** A key's own fixed character. The same key always gives the same voice. */
export function keyVoice({ code, width, stabilised }: Pick<KeyDef, 'code' | 'width' | 'stabilised'>): Voice {
  const random = createRandom(hash(code));
  const spread = (amount: number) => (random() * 2 - 1) * amount;
  const voice: Voice = {
    rate: 1 + spread(KEY_SPREAD.rate),
    gain: 1 + spread(KEY_SPREAD.gain),
    tone: spread(KEY_SPREAD.tone),
    body: 0,
    rattle: 0,
  };
  if (stabilised) {
    // The space bar is far wider than the others, so it goes lowest.
    voice.rate *= 0.9 - 0.02 * (width - 1.75);
    voice.gain *= 1.12;
    voice.tone -= 1.5;
    voice.body = 4 + 0.5 * (width - 1.75);
    voice.rattle = 1;
  }
  return voice;
}

/** The slight difference between one press and the next. */
export function varyPress(voice: Voice, random: () => number = Math.random): Voice {
  const spread = (amount: number) => (random() * 2 - 1) * amount;
  return {
    ...voice,
    rate: voice.rate * (1 + spread(PRESS_SPREAD.rate)),
    gain: voice.gain * (1 + spread(PRESS_SPREAD.gain)),
    tone: voice.tone + spread(PRESS_SPREAD.tone),
  };
}

/** Picks a sample at random, but never the one that just played. */
export function nextSample(count: number, last: number, random: () => number = Math.random): number {
  if (count < 2) return 0;
  if (last < 0) return Math.floor(random() * count);
  return (last + 1 + Math.floor(random() * (count - 1))) % count;
}

/** Stereo position for each key, from the left to the right of the board. */
export function keyPans(layout: Layout): Map<string, number> {
  return new Map(
    layout.keys.map((key) => [key.code, (((key.x + key.width / 2) / layout.width) * 2 - 1) * PAN_WIDTH]),
  );
}
