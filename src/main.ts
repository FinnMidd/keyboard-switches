import './style.css';
import { ansi75 } from './data/layout';
import { createStage } from './render/scene';

const canvas = document.querySelector<HTMLCanvasElement>('#board')!;
createStage(canvas, ansi75.width + 0.9, ansi75.height + 0.9);
