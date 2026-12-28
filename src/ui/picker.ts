import type { SwitchDef } from '../data/switches';
import { readSetting, saveSetting } from './storage';

/** Radio buttons, so arrow keys and screen readers work without extra code. */
export function setUpPicker(
  root: HTMLElement,
  switches: [SwitchDef, ...SwitchDef[]],
  choose: (choice: SwitchDef) => void,
): void {
  const saved = readSetting('switch');
  const current = switches.find((entry) => entry.id === saved) ?? switches[0];

  for (const entry of switches) {
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'switch';
    input.value = entry.id;
    input.checked = entry === current;
    input.addEventListener('change', () => {
      saveSetting('switch', entry.id);
      choose(entry);
      label.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });

    const swatch = document.createElement('span');
    swatch.className = 'swatch';
    swatch.style.backgroundColor = entry.stemColor;
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = entry.name;
    const type = document.createElement('span');
    type.className = 'type';
    type.textContent = entry.type;

    const label = document.createElement('label');
    label.title = entry.description;
    label.append(input, swatch, name, type);
    root.append(label);
  }
  choose(current);
  root.querySelector(':checked')?.parentElement?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
