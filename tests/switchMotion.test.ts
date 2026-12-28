import { describe, expect, it } from 'vitest';
import { KeyAnimator } from '../src/render/animation';
import { advance, timeToDepth, type SwitchFeel } from '../src/switchMotion';

const linear: SwitchFeel = { travel: 4, actuation: 2, spring: { top: 35, bottom: 60 }, bump: 0 };
const run = (animator: KeyAnimator, frames: number): boolean => {
  let active = true;
  for (let i = 0; i < frames; i++) active = animator.update(1 / 60);
  return active;
};

describe('switch motion', () => {
  it('stays within the travel and comes to rest both ways', () => {
    const motion = { depth: 0, velocity: 0 };
    for (const pressed of [true, false]) {
      let steps = 0;
      while (advance(motion, pressed, linear, 1 / 60)) {
        expect(motion.depth).toBeGreaterThanOrEqual(0);
        expect(motion.depth).toBeLessThanOrEqual(4);
        expect(++steps).toBeLessThan(30);
      }
      expect(motion.depth).toBe(pressed ? 4 : 0);
    }
  });

  it('takes longer with a heavier spring or a tactile bump', () => {
    const base = timeToDepth(linear, 4);
    expect(timeToDepth({ ...linear, spring: { top: 55, bottom: 80 } }, 4)).toBeGreaterThan(base);
    expect(timeToDepth({ ...linear, bump: 25 }, 4)).toBeGreaterThan(base);
  });
});

describe('KeyAnimator', () => {
  it('shows a tap that starts and ends between two frames', () => {
    const depths: number[] = [];
    const animator = new KeyAnimator(linear, (_, depth) => depths.push(depth), () => false);
    animator.setPressed('KeyA', true);
    animator.setPressed('KeyA', false);
    expect(run(animator, 40)).toBe(false);
    expect(Math.max(...depths)).toBeGreaterThan(2);
    expect(depths.at(-1)).toBe(0);
  });

  it('jumps straight to the end with reduced motion', () => {
    const depths: number[] = [];
    const animator = new KeyAnimator(linear, (_, depth) => depths.push(depth), () => true);
    animator.setPressed('KeyA', true);
    expect(animator.update(1 / 60)).toBe(false);
    expect(depths).toEqual([4]);
  });
});
