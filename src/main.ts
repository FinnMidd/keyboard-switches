import '@fontsource-variable/inter/wght.css';
import './style.css';
import { ansi75 } from './data/layout';
import { KeyState } from './input/keyState';
import { attachPhysicalKeyboard } from './input/physical';
import { attachPointer } from './input/pointer';
import { KeyAnimator } from './render/animation';
import { createKeyboard } from './render/keyboard';
import { loadLegendFont } from './render/legends';
import { createStage } from './render/scene';

const canvas = document.querySelector<HTMLCanvasElement>('#board')!;
const stage = createStage(canvas, ansi75.width + 0.9, ansi75.height + 0.9);
await loadLegendFont();
const keyboard = createKeyboard(ansi75, stage.renderer.capabilities.getMaxAnisotropy());
keyboard.setSwitchColors('#6f97cc', '#b9c9de');
stage.scene.add(keyboard.group);
stage.invalidate();

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const setDamping = () => {
  stage.controls.enableDamping = !reducedMotion.matches;
};
reducedMotion.addEventListener('change', setDamping);
setDamping();

const animator = new KeyAnimator(
  { travel: 4, actuation: 2, spring: { top: 35, bottom: 60 }, bump: 0 },
  keyboard.setKeyDepth,
  () => reducedMotion.matches,
);
stage.onFrame((dt) => animator.update(dt));

const keys = new KeyState(new Set(ansi75.keys.map((key) => key.code)));
keys.listen({
  press(code) {
    animator.setPressed(code, true);
    stage.invalidate();
  },
  release(code) {
    animator.setPressed(code, false);
    stage.invalidate();
  },
});

attachPointer(canvas, keys, (x, y) => {
  const instance = stage.pick(x, y, keyboard.caps);
  return instance === undefined ? undefined : keyboard.codeAt(instance);
});
attachPhysicalKeyboard(window, keys, {
  focusArea() {
    const focused = document.activeElement;
    if (focused === canvas) return 'board';
    return focused && focused !== document.body ? 'control' : 'page';
  },
  leaveBoard: () => canvas.blur(),
  isMac: navigator.platform.startsWith('Mac'),
});

const releaseAll = () => keys.releaseAll();
window.addEventListener('blur', releaseAll);
window.addEventListener('pagehide', releaseAll);
document.addEventListener('visibilitychange', releaseAll);
