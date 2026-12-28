import type { SwitchFeel } from '../switchMotion';

export type SwitchType = 'linear' | 'tactile' | 'clicky' | 'silent';

export interface SwitchDef {
  id: string;
  name: string;
  type: SwitchType;
  description: string;
  colors: { stem: string; housing: string };
  feel: SwitchFeel;
}

export const switches: [SwitchDef, ...SwitchDef[]] = [
  {
    id: 'breeze',
    name: 'Breeze',
    type: 'linear',
    description: 'Light and smooth all the way down.',
    colors: { stem: '#e0525a', housing: '#d8c3c6' },
    feel: { travel: 4, actuation: 2, spring: { top: 30, bottom: 50 }, bump: 0 },
  },
];
