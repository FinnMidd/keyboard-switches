/** Settings are a nicety, so carry on without them when storage is blocked. */
export function readSetting(key: string): string | null {
  try {
    return localStorage.getItem(`keyboard-switches:${key}`);
  } catch {
    return null;
  }
}

export function saveSetting(key: string, value: string): void {
  try {
    localStorage.setItem(`keyboard-switches:${key}`, value);
  } catch {
    // Private windows can refuse writes.
  }
}
