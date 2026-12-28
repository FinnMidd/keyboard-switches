import '@fontsource-variable/inter/wght.css';
import './style.css';
import { ansi75 } from './data/layout';
import { KeyState } from './input/keyState';
import { attachPhysicalKeyboard } from './input/physical';
import { attachPointer } from './input/pointer';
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

const keys = new KeyState(new Set(ansi75.keys.map((key) => key.code)));
keys.listen({
  press(code) {
    keyboard.setKeyDepth(code, 4);
    stage.invalidate();
  },
  release(code) {
    keyboard.setKeyDepth(code, 0);
    stage.invalidate();
  },
});

const caps = [...keyboard.caps.values()];
attachPointer(canvas, keys, (x, y) => stage.pick(x, y, caps));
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
