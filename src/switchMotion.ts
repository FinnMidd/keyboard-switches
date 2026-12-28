/** Distances in millimetres, forces in grams, as switch makers list them. */
export interface SwitchFeel {
  travel: number;
  actuation: number;
  /** Spring force at the top and bottom of the stroke. */
  spring: { top: number; bottom: number };
  /** Extra force to push through around the actuation point. Zero for linears. */
  bump: number;
}

export interface KeyMotion {
  depth: number;
  velocity: number;
}

/**
 * Real presses bottom out in under two frames, too quick to tell switches apart by eye.
 * These run at roughly half speed so the spring and travel can be seen.
 */
const FINGER_FORCE = 115;
const ACCELERATION_PER_GRAM = 65;
const DRAG = 14;
const BUMP_HALF_WIDTH = 0.7;
const TOP_BOUNCE = 0.22;
const STEP = 1 / 1000;

function resistance(feel: SwitchFeel, depth: number): number {
  const { top, bottom } = feel.spring;
  const spring = top + (bottom - top) * (depth / feel.travel);
  const offset = (depth - feel.actuation) / BUMP_HALF_WIDTH;
  return spring + feel.bump * Math.max(0, 1 - offset * offset);
}

/** Moves the key on by dt seconds. Returns false once it has come to rest. */
export function advance(motion: KeyMotion, pressed: boolean, feel: SwitchFeel, dt: number): boolean {
  for (let left = dt; left > 0; left -= STEP) {
    const step = Math.min(STEP, left);
    const force = (pressed ? FINGER_FORCE : 0) - resistance(feel, motion.depth);
    motion.velocity += (force * ACCELERATION_PER_GRAM - motion.velocity * DRAG) * step;
    motion.depth += motion.velocity * step;
    if (motion.depth >= feel.travel) {
      motion.depth = feel.travel;
      motion.velocity = 0;
      if (pressed) return false;
    } else if (motion.depth <= 0) {
      motion.depth = 0;
      motion.velocity *= -TOP_BOUNCE;
      if (!pressed && motion.velocity < 15) {
        motion.velocity = 0;
        return false;
      }
    }
  }
  return true;
}

/** Seconds for a normal press to get from rest to a given depth. */
export function timeToDepth(feel: SwitchFeel, depth: number): number {
  const motion: KeyMotion = { depth: 0, velocity: 0 };
  let time = 0;
  while (motion.depth < depth && time < 0.2) {
    advance(motion, true, feel, STEP);
    time += STEP;
  }
  return time;
}
