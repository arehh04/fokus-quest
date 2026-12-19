/**
 * Node 25 and later ship their own `localStorage`. Without a backing file it is
 * unusable, and it shadows the jsdom one that the tests rely on. Install a small
 * in-memory Storage when the global one is missing or broken.
 */
class MemoryStorage implements Storage {
  private data = new Map<string, string>();
  get length(): number {
    return this.data.size;
  }
  clear(): void {
    this.data.clear();
  }
  getItem(key: string): string | null {
    return this.data.has(key) ? (this.data.get(key) as string) : null;
  }
  key(index: number): string | null {
    return Array.from(this.data.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.data.delete(key);
  }
  setItem(key: string, value: string): void {
    this.data.set(key, String(value));
  }
}

function usable(): boolean {
  try {
    const s = globalThis.localStorage;
    return !!s && typeof s.clear === 'function' && typeof s.setItem === 'function';
  } catch {
    return false;
  }
}

if (!usable()) {
  Object.defineProperty(globalThis, 'localStorage', {
    value: new MemoryStorage(),
    configurable: true,
    writable: true,
  });
}
