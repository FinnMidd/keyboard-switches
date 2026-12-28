import { describe, expect, it } from 'vitest';
import { ansi75 } from '../src/data/layout';

describe('75% ANSI layout', () => {
  it('has 84 keys with unique codes', () => {
    expect(ansi75.keys).toHaveLength(84);
    expect(new Set(ansi75.keys.map((k) => k.code)).size).toBe(84);
  });

  it('fills every row edge to edge without overlaps', () => {
    for (let y = 0; y < ansi75.height; y++) {
      let edge = 0;
      for (const k of ansi75.keys.filter((k) => k.y === y)) {
        expect(k.x).toBe(edge);
        edge += k.width;
      }
      expect(edge).toBe(ansi75.width);
    }
  });

  it('puts homing bars on F and J only', () => {
    expect(ansi75.keys.filter((k) => k.homing).map((k) => k.code)).toEqual(['KeyF', 'KeyJ']);
  });

  it('maps the digit row to the right codes', () => {
    const digits = ansi75.keys.filter((k) => k.code.startsWith('Digit'));
    expect(digits.map((k) => `${k.code} ${k.legend} ${k.shifted}`)).toEqual([
      'Digit1 1 !', 'Digit2 2 @', 'Digit3 3 #', 'Digit4 4 $', 'Digit5 5 %',
      'Digit6 6 ^', 'Digit7 7 &', 'Digit8 8 *', 'Digit9 9 (', 'Digit0 0 )',
    ]);
  });
});
