import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ansi75 } from '../src/data/layout';
import { KeyState } from '../src/input/keyState';
import { attachPhysicalKeyboard, type FocusArea } from '../src/input/physical';

let target: EventTarget;
let log: string[];
let area: FocusArea;
let leaveBoard: ReturnType<typeof vi.fn<() => void>>;

function setUp(isMac = false): void {
  target = new EventTarget();
  log = [];
  area = 'page';
  leaveBoard = vi.fn<() => void>();
  const state = new KeyState(new Set(ansi75.keys.map((key) => key.code)));
  state.listen({ press: (c) => log.push(`+${c}`), release: (c) => log.push(`-${c}`) });
  attachPhysicalKeyboard(target, state, { focusArea: () => area, leaveBoard, isMac });
}

function send(type: 'keydown' | 'keyup', code: string, extra: Partial<KeyboardEvent> = {}): Event {
  const event = Object.assign(new Event(type, { cancelable: true }), { code, key: code, ...extra });
  target.dispatchEvent(event);
  return event;
}

beforeEach(() => {
  vi.useFakeTimers();
  setUp();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('physical keyboard', () => {
  it('maps by position, whatever character the key types', () => {
    send('keydown', 'KeyQ', { key: 'a' });
    send('keyup', 'KeyQ', { key: 'a' });
    expect(log).toEqual(['+KeyQ', '-KeyQ']);
  });

  it('ignores auto-repeat but still stops Space scrolling', () => {
    send('keydown', 'Space');
    const repeat = send('keydown', 'Space', { repeat: true });
    expect(repeat.defaultPrevented).toBe(true);
    expect(log).toEqual(['+Space']);
  });

  it('leaves browser shortcuts alone', () => {
    expect(send('keydown', 'KeyR', { ctrlKey: true }).defaultPrevented).toBe(false);
    expect(send('keydown', 'F5').defaultPrevented).toBe(false);
    expect(send('keydown', 'Slash', { ctrlKey: true }).defaultPrevented).toBe(false);
  });

  it('blocks quick find on the page', () => {
    expect(send('keydown', 'Slash').defaultPrevented).toBe(true);
    expect(send('keydown', 'Quote').defaultPrevented).toBe(true);
  });

  it('captures Tab only while the board has focus', () => {
    expect(send('keydown', 'Tab').defaultPrevented).toBe(false);
    area = 'board';
    expect(send('keydown', 'Tab').defaultPrevented).toBe(true);
    send('keydown', 'Escape');
    expect(leaveBoard).toHaveBeenCalledOnce();
  });

  it('leaves navigation keys to a focused control but still plays letters', () => {
    area = 'control';
    for (const code of ['Tab', 'Space', 'Enter', 'ArrowLeft']) {
      expect(send('keydown', code).defaultPrevented).toBe(false);
    }
    send('keydown', 'KeyA');
    expect(log).toEqual(['+KeyA']);
  });

  it('releases keys held with Cmd when Cmd comes up', () => {
    send('keydown', 'MetaLeft', { key: 'Meta', metaKey: true });
    send('keydown', 'KeyC', { metaKey: true });
    send('keydown', 'KeyC', { metaKey: true });
    send('keyup', 'MetaLeft', { key: 'Meta' });
    expect(log).toEqual(['+MetaLeft', '+KeyC', '-KeyC', '+KeyC', '-MetaLeft', '-KeyC']);
  });

  it('releases both Shifts when Windows drops a keyup', () => {
    send('keydown', 'ShiftLeft', { key: 'Shift', shiftKey: true });
    send('keydown', 'ShiftRight', { key: 'Shift', shiftKey: true });
    send('keyup', 'ShiftRight', { key: 'Shift', shiftKey: false });
    expect(log.slice(2).sort()).toEqual(['-ShiftLeft', '-ShiftRight']);
  });

  it('taps Caps Lock on macOS so it never sticks', () => {
    setUp(true);
    send('keydown', 'CapsLock');
    vi.runAllTimers();
    send('keyup', 'CapsLock');
    vi.runAllTimers();
    expect(log).toEqual(['+CapsLock', '-CapsLock', '+CapsLock', '-CapsLock']);
  });
});
