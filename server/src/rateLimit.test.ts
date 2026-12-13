import { errorBodySchema } from "@calendar/shared";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { openDatabase } from "./db.js";
import { createRateLimit } from "./rateLimit.js";
import { asDevice, registerTestDevice } from "./testing/testDevice.js";

function setup(trustedProxy = false) {
  const time = { ms: 1_000_000 };
  const middleware = createRateLimit({
    now: () => time.ms,
    trustedProxy,
    getIp: (c) => c.req.header("x-test-ip"),
  });
  const db = openDatabase(":memory:");
  const app = asDevice(createApp(db, { middleware }), registerTestDevice(db));
  const get = (ip: string, headers: Record<string, string> = {}) =>
    app.request("/api/change-log", { headers: { "x-test-ip": ip, ...headers } });
  return { time, get };
}

async function use(get: (ip: string) => Promise<Response>, ip: string, times: number) {
  let last: Response | undefined;
  for (let i = 0; i < times; i += 1) {
    last = await get(ip);
  }
  return last as Response;
}

describe("rate limit", () => {
  it("allows 120 requests from one address in a window", async () => {
    const { get } = setup();
    for (let i = 0; i < 120; i += 1) {
      expect((await get("1.1.1.1")).status).toBe(200);
    }
  });

  it("answers the 121st request with 429 and the standard error body", async () => {
    const { get } = setup();
    const res = await use(get, "1.1.1.1", 121);
    expect(res.status).toBe(429);
    const body = errorBodySchema.parse(await res.json());
    expect(body.error.code).toBe("rate_limited");
  });

  it("sends Retry-After of 1 or more seconds with a 429", async () => {
    const { get, time } = setup();
    await use(get, "1.1.1.1", 120);
    time.ms += 59_500;
    const res = await get("1.1.1.1");
    expect(res.status).toBe(429);
    expect(Number(res.headers.get("Retry-After"))).toBeGreaterThanOrEqual(1);
  });

  it("still serves a second address while the first is refused", async () => {
    const { get } = setup();
    expect((await use(get, "1.1.1.1", 121)).status).toBe(429);
    expect((await get("2.2.2.2")).status).toBe(200);
  });

  it("accepts requests again after the window ends", async () => {
    const { get, time } = setup();
    expect((await use(get, "1.1.1.1", 121)).status).toBe(429);
    time.ms += 60_000;
    expect((await get("1.1.1.1")).status).toBe(200);
  });

  it("ignores X-Forwarded-For when no proxy is trusted", async () => {
    const { get } = setup(false);
    await use((ip) => get(ip, { "x-forwarded-for": "9.9.9.1" }), "1.1.1.1", 120);
    const res = await get("1.1.1.1", { "x-forwarded-for": "9.9.9.2" });
    expect(res.status).toBe(429);
  });

  it("counts by X-Forwarded-For when the proxy is trusted", async () => {
    const { get } = setup(true);
    await use((ip) => get(ip, { "x-forwarded-for": "9.9.9.1" }), "1.1.1.1", 120);
    expect((await get("1.1.1.1", { "x-forwarded-for": "9.9.9.1" })).status).toBe(429);
    expect((await get("1.1.1.1", { "x-forwarded-for": "9.9.9.2" })).status).toBe(200);
  });
});
