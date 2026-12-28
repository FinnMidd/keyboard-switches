import './style.css';
import { createStage } from './render/scene';

const canvas = document.querySelector<HTMLCanvasElement>('#board')!;
createStage(canvas, 16.9, 6.9);
