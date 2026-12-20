import { open, type FileHandle } from "node:fs/promises";

const BOX_HEADER_BYTES = 8;
const LARGE_BOX_HEADER_BYTES = 16;
/** Bytes of mvhd that hold what is needed: version, flags, and the times, timescale and duration of version 1. */
const MVHD_V0_BYTES = 20;
const MVHD_V1_BYTES = 32;
const LENGTH_DECIMALS = 1000;

interface Box {
  payloadStart: number;
  payloadEnd: number;
}

async function readAt(file: FileHandle, position: number, length: number): Promise<Buffer | null> {
  const buffer = Buffer.alloc(length);
  const { bytesRead } = await file.read(buffer, 0, length, position);
  return bytesRead === length ? buffer : null;
}

/**
 * Finds the first box of `type` among the boxes that lie between `start` and `end`, reading only
 * headers. Returns null when there is none or when a box is broken (smaller than its header or
 * running past `end`).
 */
async function findBox(file: FileHandle, type: string, start: number, end: number): Promise<Box | null> {
  let position = start;
  while (position + BOX_HEADER_BYTES <= end) {
    const header = await readAt(file, position, BOX_HEADER_BYTES);
    if (!header) return null;
    let size = header.readUInt32BE(0);
    let headerBytes = BOX_HEADER_BYTES;
    if (size === 1) {
      const large = await readAt(file, position + BOX_HEADER_BYTES, LARGE_BOX_HEADER_BYTES - BOX_HEADER_BYTES);
      if (!large) return null;
      const largeSize = large.readBigUInt64BE(0);
      if (largeSize > BigInt(Number.MAX_SAFE_INTEGER)) return null;
      size = Number(largeSize);
      headerBytes = LARGE_BOX_HEADER_BYTES;
    } else if (size === 0) {
      size = end - position;
    }
    if (size < headerBytes || position + size > end) return null;
    if (header.toString("latin1", 4, 8) === type) {
      return { payloadStart: position + headerBytes, payloadEnd: position + size };
    }
    position += size;
  }
  return null;
}

async function readMvhdSeconds(file: FileHandle, mvhd: Box): Promise<number | null> {
  const available = mvhd.payloadEnd - mvhd.payloadStart;
  const version = await readAt(file, mvhd.payloadStart, 1);
  if (!version) return null;
  const isLarge = version[0] === 1;
  if (version[0] !== 0 && !isLarge) return null;
  const bytes = isLarge ? MVHD_V1_BYTES : MVHD_V0_BYTES;
  if (available < bytes) return null;
  const data = await readAt(file, mvhd.payloadStart, bytes);
  if (!data) return null;
  const timescale = isLarge ? data.readUInt32BE(20) : data.readUInt32BE(12);
  const duration = isLarge ? Number(data.readBigUInt64BE(24)) : data.readUInt32BE(16);
  if (timescale === 0 || duration === 0) return null;
  const seconds = Math.round((duration / timescale) * LENGTH_DECIMALS) / LENGTH_DECIMALS;
  return seconds > 0 ? seconds : null;
}

/**
 * The length in seconds of the MP4 at `path`, read from its `mvhd` box, at most 3 decimals.
 * Null when it cannot be told: a zero duration, no `moov`, a broken box, a truncated file, a file
 * that is not an MP4, or any read error. It reads box headers only, never the media data.
 */
export async function readMp4Length(path: string): Promise<number | null> {
  let file: FileHandle | undefined;
  try {
    file = await open(path, "r");
    const { size } = await file.stat();
    const moov = await findBox(file, "moov", 0, size);
    if (!moov) return null;
    const mvhd = await findBox(file, "mvhd", moov.payloadStart, moov.payloadEnd);
    if (!mvhd) return null;
    return await readMvhdSeconds(file, mvhd);
  } catch {
    // The length is only extra detail on an item, so an unreadable file is an unknown length.
    return null;
  } finally {
    await file?.close().catch(() => undefined);
  }
}
