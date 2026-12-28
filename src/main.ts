import '@fontsource-variable/inter/wght.css';
import './style.css';
import { loadSoundBank, type SoundBank } from './audio/bank';
import { SoundEngine } from './audio/engine';
import { ansi75 } from './data/layout';
import { switches, type SwitchDef } from './data/switches';
import { KeyState } from './input/keyState';
import { attachPhysicalKeyboard } from './input/physical';
import { attachPointer } from './input/pointer';
import { KeyAnimator } from './render/animation';
import { createKeyboard } from './render/keyboard';
import { loadLegendFont } from './render/legends';
import { createStage } from './render/scene';
import { setUpMute } from './ui/mute';
import { setUpPicker } from './ui/picker';

const canvas = document.querySelector<HTMLCanvasElement>('#board')!;
const stage = createStage(canvas, ansi75.width + 0.9, ansi75.height + 0.9);
await loadLegendFont();
const keyboard = createKeyboard(ansi75, stage.renderer.capabilities.getMaxAnisotropy());
stage.scene.add(keyboard.group);
stage.invalidate();

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const setDamping = () => {
  stage.controls.enableDamping = !reducedMotion.matches;
};
reducedMotion.addEventListener('change', setDamping);
setDamping();

const animator = new KeyAnimator(switches[0].feel, keyboard.setKeyDepth, () => reducedMotion.matches);
stage.onFrame((dt) => animator.update(dt));

const sound = new SoundEngine(ansi75);
// Every switch is loaded up front so changing between them is instant.
const banks = new Map<SwitchDef, Promise<SoundBank>>(
  switches.map((entry) => [entry, loadSoundBank(entry.sound)]),
);
let installed: SwitchDef;
const pickerButton = document.querySelector<HTMLButtonElement>('#picker')!;
const switchMenu = document.querySelector<HTMLElement>('#switch-menu')!;
setUpPicker(pickerButton, switchMenu, switches, (choice) => {
  installed = choice;
  keyboard.setStemColor(choice.stemColor);
  animator.feel = choice.feel;
  stage.invalidate();
  void banks.get(choice)?.then((bank) => {
    if (installed === choice) sound.setBank(bank);
  });
});
setUpMute(document.querySelector<HTMLButtonElement>('#mute')!, (muted) => sound.setMuted(muted));
// Touch only counts as a user action when the finger lifts, so listen for both ends.
for (const type of ['pointerdown', 'pointerup', 'keydown']) {
  window.addEventListener(type, () => sound.unlock(), { capture: true });
}

const keys = new KeyState(new Set(ansi75.keys.map((key) => key.code)));
keys.listen({
  press(code) {
    sound.press(code);
    animator.setPressed(code, true);
    stage.invalidate();
  },
  release(code) {
    sound.release(code);
    animator.setPressed(code, false);
    stage.invalidate();
  },
});

attachPointer(canvas, keys, (x, y) => stage.pick(x, y, keyboard.capTargets));
attachPhysicalKeyboard(window, keys, {
  focusArea() {
    const focused = document.activeElement;
    if (focused === canvas) return 'board';
    return focused && focused !== document.body ? 'control' : 'page';
  },
  leaveBoard: () => canvas.blur(),
  isMac: navigator.platform.startsWith('Mac'),
});

// After a mouse click, hand focus back so Space plays the key rather than the clicked control.
document.addEventListener('click', (event) => {
  if (event.detail > 0 && (event.target as Element).closest('.panel')) {
    setTimeout(() => canvas.focus({ preventScroll: true }));
  }
});

const releaseAll = () => keys.releaseAll();
window.addEventListener('blur', releaseAll);
window.addEventListener('pagehide', releaseAll);
document.addEventListener('visibilitychange', releaseAll);
