import { describe, expect, it } from 'vitest';
import { keyPans, keyVoice, nextSample, varyPress } from '../src/audio/variation';
import { ansi75 } from '../src/data/layout';

const keyFor = (code: string) => ansi75.keys.find((key) => key.code === code)!;
const ordinary = ansi75.keys.filter((key) => !key.stabilised);
const voices = ordinary.map(keyVoice);

describe('per-key sound', () => {
  it('gives a key the same voice every time', () => {
    expect(keyVoice(keyFor('KeyA'))).toEqual(keyVoice(keyFor('KeyA')));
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
    const voice = keyVoice(keyFor('KeyA'));
    for (const extreme of [() => 0, () => 0.999]) {
      const pressed = varyPress(voice, extreme);
      expect(Math.abs(pressed.rate / voice.rate - 1)).toBeLessThan(0.006);
      expect(Math.abs(pressed.tone - voice.tone)).toBeLessThan(0.6);
    }
  });

  it('makes the stabilised keys deeper and the space bar deepest', () => {
    const large = ansi75.keys.filter((key) => key.stabilised);
    expect(large.map((key) => key.code).sort()).toEqual(['Backspace', 'Enter', 'ShiftLeft', 'ShiftRight', 'Space']);
    const lowest = Math.min(...voices.map((v) => v.rate));
    for (const key of large) {
      expect(keyVoice(key).rate).toBeLessThan(lowest);
      expect(keyVoice(key).rattle).toBeGreaterThan(0);
    }
    const space = keyVoice(keyFor('Space')).rate;
    expect(Math.min(...large.map((key) => keyVoice(key).rate))).toBe(space);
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
