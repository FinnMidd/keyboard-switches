import { CanvasTexture, SRGBColorSpace } from 'three';
import type { KeyDef, KeyGroup, Layout } from '../data/layout';

const PX = 256;
const FONT = '"Inter Variable", system-ui, sans-serif';
/** The top face sits slightly towards the back of the cap. */
const TOP_CENTRE = 0.45;

const COLORS: Record<KeyGroup, { cap: string; ink: string }> = {
  alpha: { cap: '#eaecee', ink: '#3a4250' },
  mod: { cap: '#d3d9e0', ink: '#4a5363' },
  accent: { cap: '#9dbbe0', ink: '#27426b' },
};

const ARROW_TURNS: Record<string, number> = { '→': 0, '↓': 1, '←': 2, '↑': 3 };

function drawArrow(ctx: CanvasRenderingContext2D, x: number, y: number, quarterTurns: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((quarterTurns * Math.PI) / 2);
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-20, 0);
  ctx.lineTo(20, 0);
  ctx.moveTo(4, -16);
  ctx.lineTo(20, 0);
  ctx.lineTo(4, 16);
  ctx.stroke();
  ctx.restore();
}

function drawLegend(ctx: CanvasRenderingContext2D, key: KeyDef): void {
  const x = (key.x + key.width / 2) * PX;
  const y = (key.y + TOP_CENTRE) * PX;
  const turns = ARROW_TURNS[key.legend];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (turns !== undefined) {
    drawArrow(ctx, x, y, turns);
  } else if (key.shifted) {
    ctx.font = `500 46px ${FONT}`;
    ctx.fillText(key.shifted, x, y - 30);
    ctx.fillText(key.legend, x, y + 32);
  } else if (key.legend.length === 1) {
    ctx.font = `500 62px ${FONT}`;
    ctx.fillText(key.legend, x, y);
  } else {
    ctx.font = `500 37px ${FONT}`;
    ctx.fillText(key.legend, x, y);
  }
}

/** Canvas text silently falls back to another font unless this has loaded first. */
export async function loadLegendFont(): Promise<void> {
  await document.fonts.load(`500 62px ${FONT}`).catch(() => undefined);
}

/** One texture for the whole board, laid out like the board itself. */
export function createLegendTexture(layout: Layout, anisotropy: number): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = layout.width * PX;
  canvas.height = layout.height * PX;
  const ctx = canvas.getContext('2d')!;
  for (const key of layout.keys) {
    const { cap, ink } = COLORS[key.group];
    ctx.fillStyle = cap;
    ctx.fillRect(key.x * PX, key.y * PX, key.width * PX, PX);
    ctx.fillStyle = ink;
    ctx.strokeStyle = ink;
    drawLegend(ctx, key);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return texture;
}
