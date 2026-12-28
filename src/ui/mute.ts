import { readSetting, saveSetting } from './storage';

export function setUpMute(button: HTMLButtonElement, apply: (muted: boolean) => void): void {
  let muted = readSetting('muted') === 'true';
  const update = () => {
    button.setAttribute('aria-pressed', String(muted));
    apply(muted);
  };
  button.addEventListener('click', () => {
    muted = !muted;
    saveSetting('muted', String(muted));
    update();
  });
  update();
}
