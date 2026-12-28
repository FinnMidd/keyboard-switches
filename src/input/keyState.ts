export interface KeyListener {
  press(code: string): void;
  release(code: string): void;
}

/**
 * Tracks which inputs are holding each key. A key goes down with its first holder and comes up
 * with its last, so a mouse click and a physical key on the same cap can overlap safely.
 */
export class KeyState {
  private readonly holders = new Map<string, Set<string>>();
  private readonly listeners: KeyListener[] = [];

  constructor(private readonly codes: ReadonlySet<string>) {}

  listen(listener: KeyListener): void {
    this.listeners.push(listener);
  }

  isDown(code: string): boolean {
    return this.holders.has(code);
  }

  isHeldBy(code: string, source: string): boolean {
    return this.holders.get(code)?.has(source) ?? false;
  }

  press(code: string, source: string): void {
    if (!this.codes.has(code)) return;
    const holders = this.holders.get(code);
    if (holders) {
      holders.add(source);
      return;
    }
    this.holders.set(code, new Set([source]));
    for (const listener of this.listeners) listener.press(code);
  }

  release(code: string, source: string): void {
    const holders = this.holders.get(code);
    if (!holders?.delete(source) || holders.size > 0) return;
    this.holders.delete(code);
    for (const listener of this.listeners) listener.release(code);
  }

  releaseSource(source: string): void {
    for (const code of [...this.holders.keys()]) this.release(code, source);
  }

  releaseAll(): void {
    for (const [code, holders] of [...this.holders]) {
      for (const source of [...holders]) this.release(code, source);
    }
  }
}
