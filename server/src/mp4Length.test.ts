import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readMp4Length } from "./mp4Length.js";

const SCRATCH_ROOT = resolve(import.meta.dirname, "../../.scratch/camera-tests");

function box(type: string, payload: Buffer): Buffer {
  const header = Buffer.alloc(8);
  header.writeUInt32BE(8 + payload.length, 0);
  header.write(type, 4, "latin1");
  return Buffer.concat([header, payload]);
}

function mvhdV0(timescale: number, duration: number): Buffer {
  const payload = Buffer.alloc(100);
  payload.writeUInt32BE(timescale, 12);
  payload.writeUInt32BE(duration, 16);
  return box("mvhd", payload);
}

function mvhdV1(timescale: number, duration: number): Buffer {
  const payload = Buffer.alloc(112);
  payload[0] = 1;
  payload.writeUInt32BE(timescale, 20);
  payload.writeBigUInt64BE(BigInt(duration), 24);
  return box("mvhd", payload);
}

const ftyp = box("ftyp", Buffer.from("isom0000isom", "latin1"));
const mdat = box("mdat", Buffer.alloc(2000, 7));
const moovOf = (mvhd: Buffer) => box("moov", Buffer.concat([box("free", Buffer.alloc(4)), mvhd]));

describe("readMp4Length", () => {
  let dir: string;
  const files: Record<string, Buffer> = {};

  async function lengthOf(name: string, content: Buffer): Promise<number | null> {
    const path = join(dir, name);
    await writeFile(path, content);
    return readMp4Length(path);
  }

  beforeAll(async () => {
    await mkdir(SCRATCH_ROOT, { recursive: true });
    dir = await mkdtemp(join(SCRATCH_ROOT, "mp4-"));
  });

  afterAll(async () => {
    await rm(dir, { recursive: true });
  });

  it("reads the length when moov comes first", async () => {
    files.first = Buffer.concat([ftyp, moovOf(mvhdV0(1000, 90_000)), mdat]);
    expect(await lengthOf("first.mp4", files.first)).toBe(90);
  });

  it("reads the length when moov comes last", async () => {
    expect(await lengthOf("last.mp4", Buffer.concat([ftyp, mdat, moovOf(mvhdV0(600, 54_321))]))).toBe(90.535);
  });

  it("reads a version 1 header with a 64-bit duration", async () => {
    expect(await lengthOf("v1.mp4", Buffer.concat([ftyp, mdat, moovOf(mvhdV1(1000, 12_500))]))).toBe(12.5);
  });

  it("reads past a box that uses a 64-bit size", async () => {
    const payload = Buffer.alloc(16, 1);
    const header = Buffer.alloc(16);
    header.writeUInt32BE(1, 0);
    header.write("free", 4, "latin1");
    header.writeBigUInt64BE(BigInt(16 + payload.length), 8);
    const large = Buffer.concat([header, payload]);
    expect(await lengthOf("large.mp4", Buffer.concat([ftyp, large, moovOf(mvhdV0(1000, 3000))]))).toBe(3);
  });

  it("reads a moov box whose size of 0 runs to the end of the file", async () => {
    const moov = moovOf(mvhdV0(1000, 2000));
    moov.writeUInt32BE(0, 0);
    expect(await lengthOf("zero-size.mp4", Buffer.concat([ftyp, mdat, moov]))).toBe(2);
  });

  it("returns null for a zero duration", async () => {
    expect(await lengthOf("zero.mp4", Buffer.concat([ftyp, moovOf(mvhdV0(1000, 0)), mdat]))).toBeNull();
  });

  it("returns null for a zero timescale", async () => {
    expect(await lengthOf("scale.mp4", Buffer.concat([ftyp, moovOf(mvhdV0(0, 1000)), mdat]))).toBeNull();
  });

  it("returns null when there is no moov", async () => {
    expect(await lengthOf("nomoov.mp4", Buffer.concat([ftyp, mdat]))).toBeNull();
  });

  it("returns null when moov holds no mvhd", async () => {
    const moov = box("moov", box("free", Buffer.alloc(40)));
    expect(await lengthOf("nomvhd.mp4", Buffer.concat([ftyp, mdat, moov]))).toBeNull();
  });

  it("returns null when the file is cut inside moov", async () => {
    const whole = Buffer.concat([ftyp, mdat, moovOf(mvhdV0(1000, 90_000))]);
    expect(await lengthOf("cut-moov.mp4", whole.subarray(0, whole.length - 20))).toBeNull();
  });

  it("returns null when the file is cut inside mdat before a moov at the end", async () => {
    const whole = Buffer.concat([ftyp, mdat, moovOf(mvhdV0(1000, 90_000))]);
    expect(await lengthOf("cut-mdat.mp4", whole.subarray(0, ftyp.length + 500))).toBeNull();
  });

  it("returns null for a file of a few bytes and for an empty file", async () => {
    expect(await lengthOf("tiny.mp4", Buffer.from("abc"))).toBeNull();
    expect(await lengthOf("empty.mp4", Buffer.alloc(0))).toBeNull();
  });

  it("returns null for a file that is not an MP4", async () => {
    expect(await lengthOf("text.mp4", Buffer.from("this is not a video, only some plain text ".repeat(20)))).toBeNull();
  });

  it("returns null for a box smaller than its header", async () => {
    const broken = Buffer.alloc(16);
    broken.writeUInt32BE(4, 0);
    broken.write("moov", 4, "latin1");
    expect(await lengthOf("small-box.mp4", broken)).toBeNull();
  });

  it("returns null and does not throw for a file that does not exist", async () => {
    expect(await readMp4Length(join(dir, "missing.mp4"))).toBeNull();
  });
});
