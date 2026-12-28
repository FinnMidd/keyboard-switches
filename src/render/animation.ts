import { advance, type KeyMotion, type SwitchFeel } from '../switchMotion';

interface MovingKey extends KeyMotion {
  pressed: boolean;
}

/** A tap shorter than one frame still has to dip this far before it can come back up. */
const VISIBLE_DIP = 0.6;

export class KeyAnimator {
  private readonly moving = new Map<string, MovingKey>();

  constructor(
    public feel: SwitchFeel,
    private readonly setDepth: (code: string, depth: number) => void,
    private readonly reducedMotion: () => boolean,
  ) {}

  setPressed(code: string, pressed: boolean): void {
    const key = this.moving.get(code) ?? { depth: pressed ? 0 : this.feel.travel, velocity: 0, pressed };
    key.pressed = pressed;
    this.moving.set(code, key);
  }

  /** Moves every key on. Returns true while anything still needs drawing. */
  update(dt: number): boolean {
    for (const [code, key] of this.moving) {
      let active = false;
      if (this.reducedMotion()) {
        key.depth = key.pressed ? this.feel.travel : 0;
      } else {
        const goingDown = key.pressed || (key.velocity >= 0 && key.depth < this.feel.travel * VISIBLE_DIP);
        active = advance(key, goingDown, this.feel, dt) || goingDown !== key.pressed;
      }
      this.setDepth(code, key.depth);
      if (!active) this.moving.delete(code);
    }
    return this.moving.size > 0;
  }
}
