export type Profile = 1 | 2 | 3 | 4;
export type KeyGroup = 'alpha' | 'mod' | 'accent';

/** Positions and sizes are in key units: 1u is the pitch of a normal key. */
export interface KeyDef {
  code: string;
  legend: string;
  shifted?: string;
  x: number;
  y: number;
  width: number;
  profile: Profile;
  group: KeyGroup;
  /** Raised bar for finding the home row by touch. */
  homing?: boolean;
  /** Wide keys that sit on stabilisers and sound deeper. */
  stabilised?: boolean;
}

export interface Layout {
  name: string;
  width: number;
  height: number;
  keys: KeyDef[];
}

type KeySpec = Pick<KeyDef, 'code' | 'legend'> &
  Partial<Pick<KeyDef, 'shifted' | 'width' | 'group' | 'homing' | 'stabilised'>>;

interface RowSpec {
  profile: Profile;
  keys: KeySpec[];
}

const key = (code: string, legend: string, shifted?: string): KeySpec => ({ code, legend, shifted });
const mod = (code: string, legend: string, width = 1): KeySpec => ({ code, legend, width, group: 'mod' });
const letters = (text: string): KeySpec[] => [...text].map((c) => key(`Key${c}`, c));

function buildLayout(name: string, rows: RowSpec[]): Layout {
  let width = 0;
  const keys = rows.flatMap((row, y) => {
    let x = 0;
    const placed = row.keys.map((spec): KeyDef => {
      const def: KeyDef = { width: 1, group: 'alpha', ...spec, x, y, profile: row.profile };
      x += def.width;
      return def;
    });
    width = Math.max(width, x);
    return placed;
  });
  return { name, width, height: rows.length, keys };
}

export const ansi75 = buildLayout('75% ANSI', [
  {
    profile: 1,
    keys: [
      { code: 'Escape', legend: 'Esc', group: 'accent' },
      ...Array.from({ length: 12 }, (_, i) => key(`F${i + 1}`, `F${i + 1}`)),
      mod('PrintScreen', 'PrtSc'),
      mod('Pause', 'Pause'),
      mod('Delete', 'Del'),
    ],
  },
  {
    profile: 1,
    keys: [
      key('Backquote', '`', '~'),
      ...[...'!@#$%^&*()'].map((symbol, i) => {
        const digit = String((i + 1) % 10);
        return key(`Digit${digit}`, digit, symbol);
      }),
      key('Minus', '-', '_'),
      key('Equal', '=', '+'),
      { ...mod('Backspace', 'Backspace', 2), stabilised: true },
      mod('Home', 'Home'),
    ],
  },
  {
    profile: 2,
    keys: [
      mod('Tab', 'Tab', 1.5),
      ...letters('QWERTYUIOP'),
      key('BracketLeft', '[', '{'),
      key('BracketRight', ']', '}'),
      { ...key('Backslash', '\\', '|'), width: 1.5, group: 'mod' },
      mod('PageUp', 'PgUp'),
    ],
  },
  {
    profile: 3,
    keys: [
      mod('CapsLock', 'Caps Lock', 1.75),
      ...letters('ASD'),
      { ...key('KeyF', 'F'), homing: true },
      ...letters('GH'),
      { ...key('KeyJ', 'J'), homing: true },
      ...letters('KL'),
      key('Semicolon', ';', ':'),
      key('Quote', "'", '"'),
      { code: 'Enter', legend: 'Enter', width: 2.25, group: 'accent', stabilised: true },
      mod('PageDown', 'PgDn'),
    ],
  },
  {
    profile: 4,
    keys: [
      { ...mod('ShiftLeft', 'Shift', 2.25), stabilised: true },
      ...letters('ZXCVBNM'),
      key('Comma', ',', '<'),
      key('Period', '.', '>'),
      key('Slash', '/', '?'),
      { ...mod('ShiftRight', 'Shift', 1.75), stabilised: true },
      mod('ArrowUp', '↑'),
      mod('End', 'End'),
    ],
  },
  {
    profile: 4,
    keys: [
      mod('ControlLeft', 'Ctrl', 1.25),
      mod('MetaLeft', 'Win', 1.25),
      mod('AltLeft', 'Alt', 1.25),
      { code: 'Space', legend: '', width: 6.25, stabilised: true },
      mod('AltRight', 'Alt'),
      mod('Fn', 'Fn'),
      mod('ControlRight', 'Ctrl'),
      mod('ArrowLeft', '←'),
      mod('ArrowDown', '↓'),
      mod('ArrowRight', '→'),
    ],
  },
]);
