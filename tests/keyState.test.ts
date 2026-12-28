import { beforeEach, describe, expect, it } from 'vitest';
import { KeyState } from '../src/input/keyState';

let state: KeyState;
let log: string[];

beforeEach(() => {
  state = new KeyState(new Set(['KeyA', 'KeyB', 'Space']));
  log = [];
  state.listen({
    press: (code) => log.push(`+${code}`),
    release: (code) => log.push(`-${code}`),
  });
});

describe('KeyState', () => {
  it('reports one press and one release', () => {
    state.press('KeyA', 'keyboard');
    expect(state.isDown('KeyA')).toBe(true);
    state.release('KeyA', 'keyboard');
    expect(state.isDown('KeyA')).toBe(false);
    expect(log).toEqual(['+KeyA', '-KeyA']);
  });

  it('ignores repeated presses from the same source', () => {
    state.press('KeyA', 'keyboard');
    state.press('KeyA', 'keyboard');
    state.release('KeyA', 'keyboard');
    expect(log).toEqual(['+KeyA', '-KeyA']);
  });

  it('keeps a key down until every source lets go', () => {
    state.press('KeyA', 'keyboard');
    state.press('KeyA', 'pointer:1');
    state.release('KeyA', 'keyboard');
    expect(log).toEqual(['+KeyA']);
    state.release('KeyA', 'pointer:1');
    expect(log).toEqual(['+KeyA', '-KeyA']);
  });

  it('holds several keys at once', () => {
    state.press('KeyA', 'pointer:1');
    state.press('KeyB', 'pointer:2');
    state.releaseSource('pointer:1');
    expect(state.isDown('KeyA')).toBe(false);
    expect(state.isDown('KeyB')).toBe(true);
  });

  it('releases everything exactly once', () => {
    state.press('KeyA', 'keyboard');
    state.press('KeyA', 'pointer:1');
    state.press('Space', 'keyboard');
    state.releaseAll();
    state.releaseAll();
    expect(log).toEqual(['+KeyA', '+Space', '-KeyA', '-Space']);
  });

  it('ignores unknown keys and releases without a press', () => {
    state.press('Numpad7', 'keyboard');
    state.release('KeyB', 'keyboard');
    expect(log).toEqual([]);
  });
});
