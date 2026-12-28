import './style.css';
import { ansi75 } from './data/layout';
import { createKeyboard } from './render/keyboard';
import { createStage } from './render/scene';

const canvas = document.querySelector<HTMLCanvasElement>('#board')!;
const stage = createStage(canvas, ansi75.width + 0.9, ansi75.height + 0.9);
const keyboard = createKeyboard(ansi75);
stage.scene.add(keyboard.group);
stage.invalidate();
