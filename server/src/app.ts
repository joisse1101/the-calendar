import {
  cameraDayBodySchema,
  cameraDaysBodySchema,
  cameraRangeSchema,
  deviceInputSchema,
  eventDeleteSchema,
  eventInputSchema,
  eventRangeSchema,
  eventUpdateSchema,
  meUpdateSchema,
  nameInputSchema,
  nameUpdateSchema,
  occurrenceQuerySchema,
  type ErrorBody,
  type ErrorCode,
} from "@calendar/shared";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono, type Context, type MiddlewareHandler } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import { z } from "zod";
import { FeedUnreadableError, type CameraFeed } from "./cameraFeed.js";
import type { Db } from "./db.js";
import {
  AdminRequiredError,
  DeviceBlockedError,
  DeviceUnregisteredError,
  authenticateDevice,
  readDeviceSession,
  requireAdmin,
  type RegisteredDevice,
} from "./devices.js";
import {
  NotFoundError,
  RefusedError,
  VersionConflictError,
  createEvent,
  deleteEvent,
  getEvent,
  getOccurrence,
  listChangeLog,
  listEvents,
  updateEvent,
  type EventOptions,
} from "./events.js";
import {
  CodeAttemptsError,
  CodeInvalidError,
  ColourTakenError,
  NameTakenError,
  NameUnavailableError,
  OwnNameError,
  RecordNotFoundError,
  addName,
  createCodeAttempts,
  readOverview,
  registerDevice,
  removeDevice,
  updateName,
  updateOwnProfile,
} from "./names.js";

export const DEVICE_COOKIE = "calendar_device";
/** 400 days, the longest browsers keep a cookie. */
const DEVICE_COOKIE_MAX_AGE_SECONDS = 34_560_000;
/** The one request an unregistered or blocked device is served. */
const SESSION_PATH = "/api/device/session";
const WRITE_METHODS: readonly string[] = ["POST", "PUT", "PATCH", "DELETE"];

type AppEnv = { Variables: { device: RegisteredDevice } };

export interface AppOptions extends EventOptions {
  /** Runs before every /api route; the rate limiter mounts here. */
  middleware?: MiddlewareHandler;
  /** Folder of the built web page. Without it only the API is served. */
  webDir?: string;
  /** The camera feed folder. Without it the camera routes answer "off" and footage is not found. */
  cameraFeed?: CameraFeed;
}

const API_PATH = /^\/api(\/|$)/;
/** Footage is never the calendar page, whether or not a file matches. */
const FOOTAGE_PATH = /^\/footage(\/|$)/;
const CONTENT_TYPES = { video: "video/mp4", image: "image/jpeg" } as const;
const RANGE_PATTERN = /^bytes=(\d*)-(\d*)$/;
/** A missing asset is a fault, so it answers 404 instead of opening the page. */
const ASSET_PATH = /^\/assets(\/|$)/;

class BadRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BadRequestError";
  }
}

const digitsSchema = z
  .string()
  .regex(/^\d+$/, "must be a whole number")
  .transform(Number);

const changeLogQuerySchema = z.object({
  limit: digitsSchema.optional(),
  before: digitsSchema.optional(),
});

function errorResponse(
  c: Context,
  status: ContentfulStatusCode,
  code: ErrorCode,
  message: string,
  extra: Record<string, unknown> = {},
): Response {
  const body: ErrorBody & Record<string, unknown> = { error: { code, message }, ...extra };
  return c.json(body, status);
}

/** Validates `value` and throws a BadRequestError naming the first bad field. */
function parseOrThrow<T extends z.ZodType>(schema: T, value: unknown): z.output<T> {
  const result = schema.safeParse(value);
  if (result.success) {
    return result.data;
  }
  const issue = result.error.issues[0];
  const field = issue.path.join(".");
  throw new BadRequestError(field ? `${field}: ${issue.message}` : issue.message);
}

async function readJsonBody(c: Context): Promise<unknown> {
  try {
    return await c.req.json();
  } catch {
    throw new BadRequestError("body: must be valid JSON");
  }
}

/** A cross-site form post cannot declare JSON, so this blocks it. */
const requireJsonWrites: MiddlewareHandler = async (c, next) => {
  const mediaType = c.req.header("content-type")?.split(";")[0].trim().toLowerCase();
  if (WRITE_METHODS.includes(c.req.method) && mediaType !== "application/json") {
    throw new BadRequestError("content-type: must be application/json");
  }
  await next();
};

/** Refuses every request from a device that is not registered, except asking for its state. */
function requireDevice(db: Db, options: EventOptions): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const isSessionRequest = c.req.method === "POST" && c.req.path === SESSION_PATH;
    if (!isSessionRequest) {
      c.set("device", authenticateDevice(db, getCookie(c, DEVICE_COOKIE), options));
    }
    await next();
  };
}

const requireAdminDevice: MiddlewareHandler<AppEnv> = async (c, next) => {
  requireAdmin(c.get("device"));
  await next();
};

function readPathId(c: Context): number {
  return parseOrThrow(digitsSchema.pipe(z.number().int().min(1)), c.req.param("id")) as number;
}

function mountAdminRoutes(app: Hono<AppEnv>, db: Db, options: EventOptions): void {
  const codeAttempts = createCodeAttempts();

  app.use("/api/admin/*", requireAdminDevice);

  app.get("/api/admin/overview", (c) => c.json(readOverview(db)));

  app.post("/api/admin/names", async (c) => {
    const input = parseOrThrow(nameInputSchema, await readJsonBody(c));
    return c.json(addName(db, c.get("device").id, input, options), 201);
  });

  app.patch("/api/admin/names/:id", async (c) => {
    const id = readPathId(c);
    const update = parseOrThrow(nameUpdateSchema, await readJsonBody(c));
    return c.json(updateName(db, c.get("device").id, id, update, options));
  });

  app.post("/api/admin/devices", async (c) => {
    const input = parseOrThrow(deviceInputSchema, await readJsonBody(c));
    return c.json(registerDevice(db, c.get("device").id, input, codeAttempts, options), 201);
  });

  app.delete("/api/admin/devices/:id", (c) => {
    removeDevice(db, c.get("device").id, readPathId(c), options);
    return c.body(null, 204);
  });
}

const cameraDateQuerySchema = z.object({ date: z.iso.date() });

function mountCameraRoutes(app: Hono<AppEnv>, feed: CameraFeed | undefined): void {
  app.get("/api/camera/items", async (c) => {
    const { date } = parseOrThrow(cameraDateQuerySchema, c.req.query());
    if (!feed) {
      return c.json(cameraDayBodySchema.parse({ state: "off" }));
    }
    const [year, month, day] = date.split("-");
    return c.json(cameraDayBodySchema.parse({ state: "ok", items: await feed.listDay(year, month, day) }));
  });

  app.get("/api/camera/days", async (c) => {
    const { from, to } = parseOrThrow(cameraRangeSchema, c.req.query());
    if (!feed) {
      return c.json(cameraDaysBodySchema.parse({ state: "off" }));
    }
    return c.json(cameraDaysBodySchema.parse({ state: "ok", days: await feed.daysWithFootage(from, to) }));
  });
}

type ByteRange = { start: number; end: number } | "unsatisfiable" | null;

/** Reads one `bytes=a-b`, `bytes=a-` or `bytes=-n` range. Anything else is ignored (null). */
function parseByteRange(header: string | undefined, size: number): ByteRange {
  const match = header === undefined ? null : RANGE_PATTERN.exec(header.trim());
  if (!match || (match[1] === "" && match[2] === "")) return null;
  if (match[1] === "") {
    const suffix = Number(match[2]);
    return suffix === 0 || size === 0 ? "unsatisfiable" : { start: Math.max(0, size - suffix), end: size - 1 };
  }
  const start = Number(match[1]);
  const end = match[2] === "" ? size - 1 : Math.min(Number(match[2]), size - 1);
  return start >= size || end < start ? "unsatisfiable" : { start, end };
}

/** Footage sits outside /api, so a day of thumbnails does not use up the request limit. */
function mountFootageRoute(app: Hono<AppEnv>, db: Db, options: EventOptions, feed: CameraFeed | undefined): void {
  app.use("/footage/*", requireDevice(db, options));

  app.get("/footage/:year/:month/:day/:file", async (c) => {
    const { year, month, day, file: name } = c.req.param();
    const file = feed ? await feed.openFile(year, month, day, name) : null;
    if (!file) {
      return errorResponse(c, 404, "not_found", "Footage not found");
    }
    c.header("Content-Type", CONTENT_TYPES[file.kind]);
    c.header("Accept-Ranges", "bytes");
    c.header("Cache-Control", "private, no-store");

    const range = parseByteRange(c.req.header("range"), file.size);
    if (range === "unsatisfiable") {
      c.header("Content-Range", `bytes */${file.size}`);
      return c.body(null, 416);
    }
    if (file.size === 0) {
      c.header("Content-Length", "0");
      return c.body(null, 200);
    }
    const { start, end } = range ?? { start: 0, end: file.size - 1 };
    c.header("Content-Length", String(end - start + 1));
    if (range) {
      c.header("Content-Range", `bytes ${start}-${end}/${file.size}`);
    }
    // Cancelling the web stream, as a disconnecting client does, closes the file.
    const body = Readable.toWeb(createReadStream(file.path, { start, end })) as ReadableStream<Uint8Array>;
    return c.body(body, range ? 206 : 200);
  });
}

/**
 * Serves the files of `webDir` to reads outside /api, and its index.html to any other such read
 * that is not under /assets, so the browser's own routes survive a reload.
 */
function mountWebPage(app: Hono<AppEnv>, webDir: string): void {
  const serveFile = serveStatic({ root: webDir });
  const servePage = serveStatic({ root: webDir, path: "index.html" });

  const isServerPath = (path: string) => API_PATH.test(path) || FOOTAGE_PATH.test(path);

  app.get("*", (c, next) => (isServerPath(c.req.path) ? next() : serveFile(c, next)));
  app.get("*", (c, next) => {
    const isPageAddress = !isServerPath(c.req.path) && !ASSET_PATH.test(c.req.path);
    return isPageAddress ? servePage(c, next) : next();
  });
}

export function createApp(db: Db, options: AppOptions = {}): Hono<AppEnv> {
  const app = new Hono<AppEnv>();
  const eventOptions: EventOptions = { clock: options.clock };

  if (options.middleware) {
    app.use("/api/*", options.middleware);
  }
  app.use("/api/*", requireJsonWrites);
  app.use("/api/*", requireDevice(db, eventOptions));

  app.post(SESSION_PATH, (c) => {
    const { token, session } = readDeviceSession(db, getCookie(c, DEVICE_COOKIE), eventOptions);
    // No Secure flag: the Pi serves plain http.
    setCookie(c, DEVICE_COOKIE, token, {
      httpOnly: true,
      sameSite: "Strict",
      path: "/",
      maxAge: DEVICE_COOKIE_MAX_AGE_SECONDS,
    });
    return c.json(session);
  });

  // Not under /api/admin: any registered device may change its own name and colour. It answers
  // with the device's new state, in the shape of the `registered` session.
  app.patch("/api/me", async (c) => {
    const update = parseOrThrow(meUpdateSchema, await readJsonBody(c));
    updateOwnProfile(db, c.get("device").id, update, eventOptions);
    const { session } = readDeviceSession(db, getCookie(c, DEVICE_COOKIE), eventOptions);
    return c.json(session);
  });

  app.get("/api/events", (c) => {
    const { from, to } = parseOrThrow(eventRangeSchema, c.req.query());
    return c.json({ events: listEvents(db, from, to) });
  });

  app.get("/api/events/:id", (c) => {
    const id = readPathId(c);
    const { occurrenceDate } = parseOrThrow(occurrenceQuerySchema, c.req.query());
    const event = occurrenceDate === undefined ? getEvent(db, id) : getOccurrence(db, id, occurrenceDate);
    if (!event) {
      throw new NotFoundError(id);
    }
    return c.json(event);
  });

  app.post("/api/events", async (c) => {
    const input = parseOrThrow(eventInputSchema, await readJsonBody(c));
    return c.json(createEvent(db, input, c.get("device").nameId, eventOptions), 201);
  });

  app.put("/api/events/:id", async (c) => {
    const id = readPathId(c);
    const input = parseOrThrow(eventUpdateSchema, await readJsonBody(c));
    return c.json(updateEvent(db, id, input, c.get("device").nameId, eventOptions));
  });

  app.delete("/api/events/:id", async (c) => {
    const id = readPathId(c);
    const input = parseOrThrow(eventDeleteSchema, await readJsonBody(c));
    deleteEvent(db, id, input, c.get("device").nameId, eventOptions);
    return c.body(null, 204);
  });

  app.get("/api/change-log", (c) => {
    const query = parseOrThrow(changeLogQuerySchema, c.req.query());
    return c.json({ entries: listChangeLog(db, query) });
  });

  mountAdminRoutes(app, db, eventOptions);
  mountCameraRoutes(app, options.cameraFeed);
  mountFootageRoute(app, db, eventOptions, options.cameraFeed);

  // After the API routes, so they are matched first.
  if (options.webDir) {
    mountWebPage(app, options.webDir);
  }

  app.notFound((c) => errorResponse(c, 404, "not_found", "Route not found"));

  app.onError((error, c) => {
    if (error instanceof BadRequestError || error instanceof RefusedError) {
      return errorResponse(c, 400, "bad_request", error.message);
    }
    if (error instanceof DeviceUnregisteredError) {
      return errorResponse(c, 401, "device_unregistered", error.message);
    }
    if (error instanceof DeviceBlockedError) {
      return errorResponse(c, 403, "device_blocked", error.message);
    }
    if (error instanceof AdminRequiredError) {
      return errorResponse(c, 403, "admin_required", error.message);
    }
    if (error instanceof OwnNameError) {
      return errorResponse(c, 403, "own_name", error.message);
    }
    if (error instanceof NameTakenError) {
      return errorResponse(c, 409, "name_taken", error.message);
    }
    if (error instanceof ColourTakenError) {
      return errorResponse(c, 409, "colour_taken", error.message, {
        takenColours: error.takenColours,
      });
    }
    if (error instanceof NameUnavailableError) {
      return errorResponse(c, 400, "bad_request", error.message);
    }
    if (error instanceof CodeInvalidError) {
      return errorResponse(c, 400, "code_invalid", error.message);
    }
    if (error instanceof CodeAttemptsError) {
      c.header("Retry-After", String(error.retryAfterSeconds));
      return errorResponse(c, 429, "code_attempts", error.message);
    }
    if (error instanceof RecordNotFoundError) {
      return errorResponse(c, 404, "not_found", error.message);
    }
    if (error instanceof NotFoundError) {
      return errorResponse(c, 404, "not_found", error.message);
    }
    if (error instanceof VersionConflictError) {
      return errorResponse(c, 409, "version_conflict", error.message, { current: error.current });
    }
    if (error instanceof FeedUnreadableError) {
      console.error(JSON.stringify({ level: "error", event: "feed_unreadable", message: error.message }));
      return errorResponse(c, 503, "feed_unreadable", error.message);
    }
    console.error(JSON.stringify({ level: "error", event: "unhandled", message: error.message }));
    return errorResponse(c, 500, "internal", "Internal server error");
  });

  return app;
}
