import { describe, expect, it } from 'vitest';
import { keyPans, keyVoice, nextSample, varyPress } from '../src/audio/variation';
import { ansi75 } from '../src/data/layout';

const voices = ansi75.keys.map((key) => keyVoice(key.code));

describe('per-key sound', () => {
  it('gives a key the same voice every time', () => {
    expect(keyVoice('KeyA')).toEqual(keyVoice('KeyA'));
  });

  it('gives every key its own voice', () => {
    expect(new Set(voices.map((v) => v.rate)).size).toBe(voices.length);
  });

  it('stays subtle enough to sound like one keyboard', () => {
    for (const voice of voices) {
      // Half a semitone either way would start to sound like notes.
      expect(Math.abs(12 * Math.log2(voice.rate))).toBeLessThan(0.5);
      expect(Math.abs(20 * Math.log10(voice.gain))).toBeLessThan(1);
      expect(Math.abs(voice.tone)).toBeLessThan(3);
    }
  });

  it('varies presses far less than it varies keys', () => {
    const voice = keyVoice('KeyA');
    for (const extreme of [() => 0, () => 0.999]) {
      const pressed = varyPress(voice, extreme);
      expect(Math.abs(pressed.rate / voice.rate - 1)).toBeLessThan(0.006);
      expect(Math.abs(pressed.tone - voice.tone)).toBeLessThan(0.6);
    }
  });

  it('pans gently from left to right', () => {
    const pans = keyPans(ansi75);
    expect(pans.get('Escape')).toBeLessThan(-0.3);
    expect(pans.get('Delete')).toBeGreaterThan(0.3);
    for (const pan of pans.values()) expect(Math.abs(pan)).toBeLessThanOrEqual(0.35);
  });
});

describe('sample rotation', () => {
  it('uses every sample and never repeats one straight away', () => {
    const seen = new Set<number>();
    let last = -1;
    for (let i = 0; i < 500; i++) {
      const next = nextSample(6, last);
      expect(next).not.toBe(last);
      expect(next).toBeGreaterThanOrEqual(0);
      expect(next).toBeLessThan(6);
      seen.add(next);
      last = next;
    }
    expect(seen.size).toBe(6);
  });

  it('copes with a single recording', () => {
    expect(nextSample(1, 0)).toBe(0);
  });
});
