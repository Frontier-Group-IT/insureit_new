// Only immutable Vehicle Image Master artwork bytes, never customer records or
// authorization results. Callers must authorize and resolve the current active
// master mapping before invoking this cache. HTTP responses remain no-store.
const TTL_MS = 120_000;
const MAX_BYTES = 24 * 1024 * 1024;
const MAX_ENTRIES = 64;
const MAX_PENDING = 16;
type Entry = { value: ArrayBuffer; expires: number };
export function createArtworkByteCache(now = Date.now) {
  const entries = new Map<string, Entry>();
  const pending = new Map<string, Promise<ArrayBuffer | null>>();
  let bytes = 0;
  function remove(key: string) {
    const entry = entries.get(key);
    if (entry) { bytes -= entry.value.byteLength; entries.delete(key); }
  }
  async function get(path: string, fit: string, load: () => Promise<ArrayBuffer | null>) {
    const key = JSON.stringify([path, fit]);
    for (const [k, entry] of entries) if (entry.expires <= now()) remove(k);
    const hit = entries.get(key);
    if (hit) {
      entries.delete(key); entries.set(key, hit);
      return hit.value;
    }
    const running = pending.get(key);
    if (running) return running;
    // Bound concurrent cache bookkeeping; excess requests still use normal loader.
    if (pending.size >= MAX_PENDING) return load();
    const task = Promise.resolve().then(load).then(value => {
      if (!value || !value.byteLength || value.byteLength > MAX_BYTES) return value;
      remove(key);
      entries.set(key, { value, expires: now() + TTL_MS });
      bytes += value.byteLength;
      while (entries.size > MAX_ENTRIES || bytes > MAX_BYTES) {
        const oldest = entries.keys().next().value;
        if (oldest === undefined) break;
        remove(oldest);
      }
      return value;
    });
    pending.set(key, task);
    const cleanup = () => { if (pending.get(key) === task) pending.delete(key); };
    void task.then(cleanup, cleanup);
    return task;
  }
  return { get };
}
export const customerArtworkByteCache = createArtworkByteCache();
