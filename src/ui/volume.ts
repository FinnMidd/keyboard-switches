import { readSetting, saveSetting } from './storage';

const DEFAULT_VOLUME = 70;

export function setUpVolume(root: HTMLElement, apply: (volume: number) => void): void {
  const slider = root.querySelector<HTMLInputElement>('input')!;
  const button = root.querySelector<HTMLButtonElement>('button')!;

  const saved = Number(readSetting('volume') ?? DEFAULT_VOLUME);
  slider.value = String(Number.isFinite(saved) ? saved : DEFAULT_VOLUME);
  let muted = readSetting('muted') === 'true';

  const update = () => {
    const level = Number(slider.value) / 100;
    slider.style.setProperty('--level', `${slider.value}%`);
    button.setAttribute('aria-pressed', String(muted));
    root.classList.toggle('muted', muted || level === 0);
    apply(muted ? 0 : level);
    saveSetting('volume', slider.value);
    saveSetting('muted', String(muted));
  };

  slider.addEventListener('input', () => {
    muted = false;
    update();
  });
  button.addEventListener('click', () => {
    muted = !muted;
    update();
  });
  update();
}
