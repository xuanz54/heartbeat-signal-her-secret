export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export class MemoryStorage implements StorageAdapter {
  private data = new Map<string, string>();

  getItem(key: string): string | null {
    return this.data.has(key) ? (this.data.get(key) as string) : null;
  }

  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }

  removeItem(key: string): void {
    this.data.delete(key);
  }

  clear(): void {
    this.data.clear();
  }
}

export const STORAGE_KEYS = {
  prefix: 'heartbeat-signal:v1:',
  autosave: 'heartbeat-signal:v1:autosave',
  meta: 'heartbeat-signal:v1:meta',
  settings: 'heartbeat-signal:v1:settings',
  slot: (slot: number) => `heartbeat-signal:v1:slot:${slot}`,
};

export function createBrowserStorage(): StorageAdapter {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const probe = `${STORAGE_KEYS.prefix}probe`;
      window.localStorage.setItem(probe, '1');
      window.localStorage.removeItem(probe);
      return {
        getItem: (key) => window.localStorage.getItem(key),
        setItem: (key, value) => window.localStorage.setItem(key, value),
        removeItem: (key) => window.localStorage.removeItem(key),
      };
    }
  } catch {
    // Private mode or blocked storage: fall back to memory so the game still runs.
  }
  return new MemoryStorage();
}

export function safeParse<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}
