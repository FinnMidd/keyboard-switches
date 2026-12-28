import type { KeyState } from './keyState';

/** Finds the key under a screen position, if there is one. */
export type KeyPicker = (clientX: number, clientY: number) => string | undefined;

export function attachPointer(canvas: HTMLCanvasElement, state: KeyState, pick: KeyPicker): void {
  // Capturing runs this before the camera controls, so a press on a key never starts an orbit.
  canvas.addEventListener(
    'pointerdown',
    (event) => {
      if (event.button !== 0) return;
      const code = pick(event.clientX, event.clientY);
      if (!code) return;
      event.stopImmediatePropagation();
      canvas.setPointerCapture(event.pointerId);
      state.press(code, `pointer:${event.pointerId}`);
    },
    { capture: true },
  );

  const release = (event: PointerEvent) => state.releaseSource(`pointer:${event.pointerId}`);
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);

  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || event.buttons !== 0) return;
    canvas.style.cursor = pick(event.clientX, event.clientY) ? 'pointer' : 'grab';
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}
