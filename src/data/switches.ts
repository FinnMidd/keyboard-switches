import type { SwitchSound } from '../audio/bank';
import type { SwitchFeel } from '../switchMotion';

export type SwitchType = 'linear' | 'tactile' | 'clicky' | 'silent';

export interface SwitchDef {
  id: string;
  name: string;
  type: SwitchType;
  description: string;
  colors: { stem: string; housing: string };
  feel: SwitchFeel;
  sound: SwitchSound;
}

export const switches: [SwitchDef, ...SwitchDef[]] = [
  {
    id: 'breeze',
    name: 'Breeze',
    type: 'linear',
    description: 'Light and smooth all the way down.',
    colors: { stem: '#e0525a', housing: '#d8c3c6' },
    feel: { travel: 4, actuation: 2, spring: { top: 30, bottom: 50 }, bump: 0 },
    sound: {
      press: {
        level: 0.8,
        noise: { cutoff: 5600, decay: 5, gain: 0.8 },
        modes: [
          [215, 16, 0.2],
          [430, 13, 0.32],
          [910, 9, 0.42],
          [1760, 6.5, 0.42],
          [3100, 4.5, 0.32],
          [5200, 3, 0.2],
        ],
        tail: { cutoff: 900, decay: 24, gain: 0.12 },
      },
      release: {
        level: 0.36,
        noise: { cutoff: 7500, decay: 3.5, gain: 0.7 },
        modes: [
          [340, 10, 0.12],
          [660, 8, 0.24],
          [1480, 6, 0.42],
          [2700, 4.5, 0.42],
          [4500, 3, 0.3],
        ],
        tail: { cutoff: 1300, decay: 16, gain: 0.1 },
      },
    },
  },
];
