import type { SwitchDef } from '../data/switches';
import { readSetting, saveSetting } from './storage';

function element(tag: string, className: string, text = ''): HTMLElement {
  const el = document.createElement(tag);
  el.className = className;
  el.textContent = text;
  return el;
}

function createSwatch(entry: SwitchDef): HTMLElement {
  const swatch = element('span', 'swatch');
  swatch.style.backgroundColor = entry.stemColor;
  return swatch;
}

/** The menu holds radio buttons, so arrow keys and screen readers work without extra code. */
export function setUpPicker(
  button: HTMLButtonElement,
  menu: HTMLElement,
  switches: [SwitchDef, ...SwitchDef[]],
  choose: (choice: SwitchDef) => void,
): void {
  const saved = readSetting('switch');
  const current = switches.find((entry) => entry.id === saved) ?? switches[0];

  const install = (entry: SwitchDef) => {
    button.replaceChildren(createSwatch(entry), element('span', 'name', entry.name));
    choose(entry);
  };

  for (const entry of switches) {
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'switch';
    input.value = entry.id;
    input.checked = entry === current;
    input.addEventListener('change', () => {
      saveSetting('switch', entry.id);
      install(entry);
    });

    const label = document.createElement('label');
    label.append(
      input,
      createSwatch(entry),
      element('span', 'name', entry.name),
      element('span', 'type', entry.type),
      element('span', 'description', entry.description),
    );
    label.addEventListener('pointerup', () => setTimeout(() => menu.hidePopover()));
    menu.append(label);
  }

  menu.addEventListener('toggle', () => {
    if (menu.matches(':popover-open') && document.activeElement === button) {
      menu.querySelector<HTMLInputElement>('input:checked')?.focus();
    }
  });
  menu.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') menu.hidePopover();
  });
  install(current);
}
