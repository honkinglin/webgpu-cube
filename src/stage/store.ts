import { useEffect, useReducer } from "preact/hooks";

/** 极简可订阅对象，配合 useStore 在组件里使用 */
export class Store {
  private listeners = new Set<() => void>();
  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  }
  protected emit() { for (const fn of [...this.listeners]) fn(); }
}

export function useStore<T extends Store>(store: T): T {
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  useEffect(() => store.subscribe(() => refresh(undefined as never)), [store]);
  return store;
}

export function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(`twist:${key}`);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch { return fallback; }
}
export function writeLocal(key: string, value: unknown) {
  try { localStorage.setItem(`twist:${key}`, JSON.stringify(value)); } catch { /* 隐私模式或存满时，只是不保存 */ }
}
