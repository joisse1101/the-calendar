import {
  eventDeleteSchema,
  eventInputSchema,
  eventUpdateSchema,
  type ErrorBody,
  type ErrorCode,
} from "@calendar/shared";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono, type Context, type MiddlewareHandler } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { z } from "zod";
import type { Db } from "./db.js";
import {
  NotFoundError,
  VersionConflictError,
  createEvent,
  deleteEvent,
  getEvent,
  listChangeLog,
  listEvents,
  updateEvent,
  type EventOptions,
} from "./events.js";

export interface AppOptions extends EventOptions {
  /** Runs before every /api route; the rate limiter mounts here. */
  middleware?: MiddlewareHandler;
  /** Folder of the built web page. Without it only the API is served. */
  webDir?: string;
}

const API_PATH = /^\/api(\/|$)/;
/** A missing asset is a fault, so it answers 404 instead of opening the page. */
const ASSET_PATH = /^\/assets(\/|$)/;

class BadRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BadRequestError";
  }
}

const rangeQuerySchema = z.object({
  from: z.iso.datetime(),
  to: z.iso.datetime(),
});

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

function readEventId(c: Context): number {
  return parseOrThrow(digitsSchema.pipe(z.number().int().min(1)), c.req.param("id")) as number;
}

/**
 * Serves the files of `webDir` to reads outside /api, and its index.html to any other such read
 * that is not under /assets, so the browser's own routes survive a reload.
 */
function mountWebPage(app: Hono, webDir: string): void {
  const serveFile = serveStatic({ root: webDir });
  const servePage = serveStatic({ root: webDir, path: "index.html" });

  app.get("*", (c, next) => (API_PATH.test(c.req.path) ? next() : serveFile(c, next)));
  app.get("*", (c, next) => {
    const isPageAddress = !API_PATH.test(c.req.path) && !ASSET_PATH.test(c.req.path);
    return isPageAddress ? servePage(c, next) : next();
  });
}

export function createApp(db: Db, options: AppOptions = {}): Hono {
  const app = new Hono();
  const eventOptions: EventOptions = { clock: options.clock };

  if (options.middleware) {
    app.use("/api/*", options.middleware);
  }

  app.get("/api/events", (c) => {
    const { from, to } = parseOrThrow(rangeQuerySchema, c.req.query());
    return c.json({ events: listEvents(db, from, to) });
  });

  app.get("/api/events/:id", (c) => {
    const id = readEventId(c);
    const event = getEvent(db, id);
    if (!event) {
      throw new NotFoundError(id);
    }
    return c.json(event);
  });

  app.post("/api/events", async (c) => {
    const input = parseOrThrow(eventInputSchema, await readJsonBody(c));
    return c.json(createEvent(db, input, eventOptions), 201);
  });

  app.put("/api/events/:id", async (c) => {
    const id = readEventId(c);
    const input = parseOrThrow(eventUpdateSchema, await readJsonBody(c));
    return c.json(updateEvent(db, id, input, eventOptions));
  });

  app.delete("/api/events/:id", async (c) => {
    const id = readEventId(c);
    const input = parseOrThrow(eventDeleteSchema, await readJsonBody(c));
    deleteEvent(db, id, input, eventOptions);
    return c.body(null, 204);
  });

  app.get("/api/change-log", (c) => {
    const query = parseOrThrow(changeLogQuerySchema, c.req.query());
    return c.json({ entries: listChangeLog(db, query) });
  });

  // After the API routes, so they are matched first.
  if (options.webDir) {
    mountWebPage(app, options.webDir);
  }

  app.notFound((c) => errorResponse(c, 404, "not_found", "Route not found"));

  app.onError((error, c) => {
    if (error instanceof BadRequestError) {
      return errorResponse(c, 400, "bad_request", error.message);
    }
    if (error instanceof NotFoundError) {
      return errorResponse(c, 404, "not_found", error.message);
    }
    if (error instanceof VersionConflictError) {
      return errorResponse(c, 409, "version_conflict", error.message, { current: error.current });
    }
    console.error(JSON.stringify({ level: "error", event: "unhandled", message: error.message }));
    return errorResponse(c, 500, "internal", "Internal server error");
  });

  return app;
}
