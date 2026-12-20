/** A file modified within this long ago may still be written to, so its length is not kept. */
export const SETTLE_MS = 60_000;

export type ReadLength = (path: string) => Promise<number | null>;

export interface LengthCache {
  get(path: string, size: number, mtimeMs: number): Promise<number | null>;
}

interface Entry {
  size: number;
  mtimeMs: number;
  length: number;
}

/**
 * Remembers the length read for a path while its size and modified time stay the same. It keeps
 * only a length that was read (not null) from a file that has not changed for a minute.
 */
export function createLengthCache(readLength: ReadLength, now: () => number = Date.now): LengthCache {
  const entries = new Map<string, Entry>();

  return {
    async get(path, size, mtimeMs) {
      const kept = entries.get(path);
      if (kept && kept.size === size && kept.mtimeMs === mtimeMs) return kept.length;

      const length = await readLength(path);
      if (length === null || now() - mtimeMs <= SETTLE_MS) {
        entries.delete(path);
      } else {
        entries.set(path, { size, mtimeMs, length });
      }
      return length;
    },
  };
}
