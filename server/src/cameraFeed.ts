import {
  cameraDayQuerySchema,
  type CameraItem,
  type CameraKind,
} from "@calendar/shared";
import { readdir, realpath, stat } from "node:fs/promises";
import { join, sep } from "node:path";
import { compareCameraItems, parseCameraName, type CameraName } from "./cameraNames.js";
import { createLengthCache, type LengthCache } from "./lengthCache.js";
import { readMp4Length } from "./mp4Length.js";

/** How many video headers are read at the same time when a day is listed. */
export const LENGTH_CONCURRENCY = 8;
const DAY_MS = 86_400_000;
const MISSING_CODES = ["ENOENT", "ENOTDIR"];
const FORBIDDEN_NAME_PARTS = ["/", "\\", "\0", ".."];

/** The feed folder cannot be resolved or read. */
export class FeedUnreadableError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "FeedUnreadableError";
  }
}

export interface CameraFile {
  /** Real path of the file, inside the feed. */
  path: string;
  size: number;
  kind: CameraKind;
}

export interface CameraFeed {
  /** Items of one day, ordered by time. A day without a folder gives an empty list. */
  listDay(year: string, month: string, day: string): Promise<CameraItem[]>;
  /** The dates from `from` to `to` ("YYYY-MM-DD", both included) that hold a matching file. */
  daysWithFootage(from: string, to: string): Promise<string[]>;
  /** The file for a camera name of that day, or null when there is none or it is refused. */
  openFile(year: string, month: string, day: string, name: string): Promise<CameraFile | null>;
}

export interface CameraFeedOptions {
  lengths?: LengthCache;
}

interface Located {
  name: CameraName;
  path: string;
  size: number;
  mtimeMs: number;
}

function errorCode(error: unknown): string | undefined {
  return error instanceof Error ? (error as NodeJS.ErrnoException).code : undefined;
}

function isMissing(error: unknown): boolean {
  const code = errorCode(error);
  return code !== undefined && MISSING_CODES.includes(code);
}

function isInside(realRoot: string, realPath: string): boolean {
  const prefix = realRoot.endsWith(sep) ? realRoot : realRoot + sep;
  return realPath === realRoot || realPath.startsWith(prefix);
}

/** Runs `work` over `values`, at most `limit` at a time, keeping the order of the results. */
async function mapLimit<T, R>(values: T[], limit: number, work: (value: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array<R>(values.length);
  let next = 0;
  async function worker(): Promise<void> {
    while (next < values.length) {
      const index = next;
      next += 1;
      results[index] = await work(values[index]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, values.length) }, worker));
  return results;
}

function datesBetween(from: string, to: string): string[] {
  const dates: string[] = [];
  const end = Date.parse(to);
  for (let time = Date.parse(from); time <= end; time += DAY_MS) {
    dates.push(new Date(time).toISOString().slice(0, 10));
  }
  return dates;
}

/**
 * The only module that touches the feed folder. It only reads: no file is opened for writing.
 * Every path is built from validated parts and refused unless its real path lies inside the
 * real path of the feed.
 */
export function createCameraFeed(root: string, options: CameraFeedOptions = {}): CameraFeed {
  const lengths = options.lengths ?? createLengthCache(readMp4Length);

  async function resolveRoot(): Promise<string> {
    try {
      const realRoot = await realpath(root);
      if (!(await stat(realRoot)).isDirectory()) {
        throw new FeedUnreadableError("The camera feed is not a folder");
      }
      return realRoot;
    } catch (error) {
      if (error instanceof FeedUnreadableError) throw error;
      throw new FeedUnreadableError("The camera feed cannot be read", { cause: error });
    }
  }

  /** Real path of a day folder, or null when it is missing or leads out of the feed. */
  async function resolveDay(realRoot: string, year: string, month: string, day: string): Promise<string | null> {
    try {
      const real = await realpath(join(realRoot, year, month, day));
      return isInside(realRoot, real) ? real : null;
    } catch (error) {
      if (isMissing(error)) return null;
      throw new FeedUnreadableError("The camera feed cannot be read", { cause: error });
    }
  }

  /** The named file as a regular file inside the feed, or null. */
  async function locate(realRoot: string, dayDir: string, name: CameraName): Promise<Located | null> {
    try {
      const real = await realpath(join(dayDir, name.name));
      if (!isInside(realRoot, real)) return null;
      const info = await stat(real);
      if (!info.isFile()) return null;
      return { name, path: real, size: info.size, mtimeMs: info.mtimeMs };
    } catch (error) {
      if (isMissing(error)) return null;
      throw new FeedUnreadableError("The camera feed cannot be read", { cause: error });
    }
  }

  async function readNames(dayDir: string): Promise<string[]> {
    try {
      return await readdir(dayDir);
    } catch (error) {
      if (isMissing(error)) return [];
      throw new FeedUnreadableError("The camera feed cannot be read", { cause: error });
    }
  }

  async function listDay(year: string, month: string, day: string): Promise<CameraItem[]> {
    const parts = cameraDayQuerySchema.parse({ year, month, day });
    const realRoot = await resolveRoot();
    const dayDir = await resolveDay(realRoot, parts.year, parts.month, parts.day);
    if (!dayDir) return [];
    const date = `${parts.year}-${parts.month}-${parts.day}`;
    const names = (await readNames(dayDir))
      .map((entry) => parseCameraName(entry, date))
      .filter((name): name is CameraName => name !== null)
      .sort(compareCameraItems);
    const located = await mapLimit(names, LENGTH_CONCURRENCY, (name) => locate(realRoot, dayDir, name));
    const files = located.filter((file): file is Located => file !== null);
    return mapLimit(files, LENGTH_CONCURRENCY, async (file) => ({
      name: file.name.name,
      kind: file.name.kind,
      time: file.name.time,
      lengthSeconds: file.name.kind === "video" ? await readLength(file) : null,
    }));
  }

  /** A read that fails gives null, never an error for the whole day. */
  async function readLength(file: Located): Promise<number | null> {
    try {
      return await lengths.get(file.path, file.size, file.mtimeMs);
    } catch {
      return null;
    }
  }

  async function hasFootage(realRoot: string, date: string): Promise<boolean> {
    const [year, month, day] = date.split("-");
    const dayDir = await resolveDay(realRoot, year, month, day);
    if (!dayDir) return false;
    for (const entry of await readNames(dayDir)) {
      const name = parseCameraName(entry, date);
      if (name && (await locate(realRoot, dayDir, name))) return true;
    }
    return false;
  }

  async function daysWithFootage(from: string, to: string): Promise<string[]> {
    const realRoot = await resolveRoot();
    const dates = datesBetween(from, to);
    const found = await mapLimit(dates, LENGTH_CONCURRENCY, (date) => hasFootage(realRoot, date));
    return dates.filter((_date, index) => found[index]);
  }

  async function openFile(year: string, month: string, day: string, name: string): Promise<CameraFile | null> {
    const parts = cameraDayQuerySchema.safeParse({ year, month, day });
    if (!parts.success || FORBIDDEN_NAME_PARTS.some((part) => name.includes(part))) return null;
    const { year: y, month: m, day: d } = parts.data;
    const parsed = parseCameraName(name, `${y}-${m}-${d}`);
    if (!parsed) return null;
    const realRoot = await resolveRoot();
    const dayDir = await resolveDay(realRoot, y, m, d);
    if (!dayDir) return null;
    const file = await locate(realRoot, dayDir, parsed);
    return file ? { path: file.path, size: file.size, kind: parsed.kind } : null;
  }

  return { listDay, daysWithFootage, openFile };
}
