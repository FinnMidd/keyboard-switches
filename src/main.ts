import '@fontsource-variable/inter/wght.css';
import './style.css';
import { ansi75 } from './data/layout';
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
