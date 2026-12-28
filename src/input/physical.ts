import type { KeyState } from './keyState';

/** Where focus is: on the 3D board, in a UI control, or nowhere in particular. */
export type FocusArea = 'board' | 'control' | 'page';

export interface PhysicalKeyboardOptions {
  focusArea(): FocusArea;
  leaveBoard(): void;
  isMac: boolean;
}

const SOURCE = 'keyboard';
const TAP_MS = 90;

/** Keys that operate a focused button, slider or menu, so they shouldn't also play. */
const CONTROL_KEYS = new Set([
  'Tab', 'Enter', 'Space', 'Escape', 'Home', 'End', 'PageUp', 'PageDown',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
]);

/** Space scrolls; slash and quote open quick find in Firefox. */
const PAGE_SHORTCUTS = new Set(['Space', 'Slash', 'Quote']);

export function attachPhysicalKeyboard(
  target: EventTarget,
  state: KeyState,
  { focusArea, leaveBoard, isMac }: PhysicalKeyboardOptions,
): void {
  const tap = (code: string) => {
    state.press(code, SOURCE);
    setTimeout(() => state.release(code, SOURCE), TAP_MS);
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const { code } = event;
    const area = focusArea();
    if (area === 'control' && CONTROL_KEYS.has(code)) return;

    const hasModifier = event.ctrlKey || event.metaKey || event.altKey;
    const needed = PAGE_SHORTCUTS.has(code) || (code === 'Tab' && area === 'board');
    if (needed && !hasModifier) event.preventDefault();
    if (event.repeat) return;

    if (code === 'Escape' && area === 'board') leaveBoard();
    if (code === 'CapsLock' && isMac) {
      // macOS sends only keydown when Caps Lock turns on and only keyup when it turns off.
      tap(code);
      return;
    }
    // A fresh keydown for a key we think is held means its keyup never arrived.
    if (state.isHeldBy(code, SOURCE)) state.release(code, SOURCE);
    state.press(code, SOURCE);
  };

  const onKeyUp = (event: KeyboardEvent) => {
    const { code } = event;
    if (code === 'CapsLock' && isMac) {
      tap(code);
    } else if (code === 'PrintScreen' && !state.isHeldBy(code, SOURCE)) {
      // Windows often sends only the keyup for Print Screen.
      tap(code);
    } else if (event.key === 'Meta') {
      // macOS sends no keyup for keys let go while Cmd is down.
      state.releaseSource(SOURCE);
    } else if (event.key === 'Shift' && !event.shiftKey) {
      // Windows can lose one keyup when both Shift keys are held.
      state.release('ShiftLeft', SOURCE);
      state.release('ShiftRight', SOURCE);
    } else {
      state.release(code, SOURCE);
    }
  };

  target.addEventListener('keydown', (event) => onKeyDown(event as KeyboardEvent));
  target.addEventListener('keyup', (event) => onKeyUp(event as KeyboardEvent));
}
