import type { SwitchSound } from '../audio/bank';
import type { SwitchFeel } from '../switchMotion';

export type SwitchType = 'linear' | 'tactile' | 'clicky' | 'silent';

export interface SwitchDef {
  id: string;
  name: string;
  type: SwitchType;
  description: string;
  stemColor: string;
  feel: SwitchFeel;
  sound: SwitchSound;
}

/** Numbered clips in public/sounds, such as mx-black-press-1.wav. */
const recordings = (id: string, presses: number, releases: number): SwitchSound => {
  const files = (part: string, count: number) =>
    Array.from({ length: count }, (_, i) => `${id}-${part}-${i + 1}.wav`);
  return { press: { files: files('press', presses) }, release: { files: files('release', releases) } };
};

export const switches: [SwitchDef, ...SwitchDef[]] = [
  {
    id: 'mx-red',
    name: 'MX Red',
    type: 'linear',
    description: 'Light and smooth all the way down.',
    stemColor: '#c93a35',
    feel: { travel: 4, actuation: 2, spring: { top: 30, bottom: 60 }, bump: 0 },
    sound: recordings('mx-red', 8, 6),
  },
  {
    id: 'mx-brown',
    name: 'MX Brown',
    type: 'tactile',
    description: 'A gentle bump, without a click.',
    stemColor: '#7b4d30',
    feel: { travel: 4, actuation: 2, spring: { top: 30, bottom: 60 }, bump: 12 },
    sound: recordings('mx-brown', 8, 6),
  },
  {
    id: 'mx-blue',
    name: 'MX Blue',
    type: 'clicky',
    description: 'A clear bump with a sharp click.',
    stemColor: '#3583c6',
    feel: { travel: 4, actuation: 2.2, spring: { top: 30, bottom: 65 }, bump: 16 },
    sound: recordings('mx-blue', 8, 6),
  },
  {
    id: 'mx-clear',
    name: 'MX Clear',
    type: 'tactile',
    description: 'A strong bump on a stiff spring.',
    stemColor: '#eeeeea',
    feel: { travel: 4, actuation: 2, spring: { top: 40, bottom: 90 }, bump: 18 },
    sound: recordings('mx-clear', 8, 6),
  },
  {
    id: 'mx-green',
    name: 'MX Green',
    type: 'clicky',
    description: 'Like Blue, with a much heavier spring.',
    stemColor: '#3a9a5b',
    feel: { travel: 4, actuation: 2.2, spring: { top: 40, bottom: 95 }, bump: 20 },
    sound: recordings('mx-green', 8, 6),
  },
  {
    id: 'mx-black',
    name: 'MX Black',
    type: 'linear',
    description: 'Smooth with a firm, heavy spring.',
    stemColor: '#2b2b2d',
    feel: { travel: 4, actuation: 2, spring: { top: 40, bottom: 80 }, bump: 0 },
    sound: recordings('mx-black', 8, 6),
  },
];
