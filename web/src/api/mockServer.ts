import {
  eventDeleteSchema,
  eventInputSchema,
  eventUpdateSchema,
  type CalendarEvent,
  type ChangeLogEntry,
  type ErrorCode,
} from "@calendar/shared";

/** A recorded write, so tests can check what the client sent. */
export interface MockWrite {
  action: "added" | "edited" | "removed";
  eventId: number;
  editor: string;
}

/** Event fields a test supplies when seeding the store. */
export type SeedEvent = Pick<CalendarEvent, "title" | "category" | "start" | "end"> &
  Partial<Pick<CalendarEvent, "allDay">>;

export interface MockServer {
  /** Drop-in replacement for fetch: `vi.stubGlobal("fetch", server.fetch)`. */
  fetch: typeof fetch;
  /** Copy of the stored events, ordered by start then id. */
  events: () => CalendarEvent[];
  /** Adds an event at version 1 and returns it. */
  seed: (event: SeedEvent) => CalendarEvent;
  /** Every create, edit and delete the server accepted, in order. */
  writes: () => MockWrite[];
  /** Copy of the change log, newest first, as GET /api/change-log returns it. */
  changeLog: () => ChangeLogEntry[];
  /** Number of requests received, including failed ones. */
  requestCount: () => number;
  /** The next request answers `status` (default 500), or fails like a network error. */
  failNext: (status?: number | "network") => void;
  /** The next request waits until the returned function is called. */
  stallNext: () => () => void;
  /** The next request answers 429. */
  rateLimitNext: () => void;
}

const FIXED_NOW = "2030-01-01T00:00:00.000Z";
const DEFAULT_MOCK_EDITOR = "Someone";
const ERROR_CODES: Record<number, ErrorCode> = {
  400: "bad_request",
  404: "not_found",
  409: "version_conflict",
  429: "rate_limited",
};

function codeForStatus(status: number): ErrorCode {
  return ERROR_CODES[status] ?? "internal";
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function errorResponse(status: number, message: string, extra: object = {}): Response {
  return jsonResponse(status, { error: { code: codeForStatus(status), message }, ...extra });
}

function requestUrl(input: Parameters<typeof fetch>[0]): URL {
  const raw = input instanceof Request ? input.url : input.toString();
  return new URL(raw, "http://localhost");
}

async function readBody(init: RequestInit | undefined): Promise<unknown> {
  try {
    return JSON.parse(typeof init?.body === "string" ? init.body : "");
  } catch {
    return undefined;
  }
}

/** The shared schemas drop `editor`, so the mock reads it from the raw body. */
function readEditor(body: unknown): string {
  const hasEditor = typeof body === "object" && body !== null && "editor" in body;
  return hasEditor && typeof body.editor === "string" ? body.editor : DEFAULT_MOCK_EDITOR;
}

/**
 * In-memory fake of the /api/events routes. It applies the same version rule as the
 * real server: an edit or delete whose version differs from the stored one gets 409
 * with the stored event as `current`.
 */
export function createMockServer(initial: SeedEvent[] = []): MockServer {
  const store = new Map<number, CalendarEvent>();
  const writes: MockWrite[] = [];
  const log: ChangeLogEntry[] = [];
  const stallGates: Array<Promise<void>> = [];
  const pending: Array<"network" | number> = [];
  let nextId = 1;
  let requests = 0;

  function seed(event: SeedEvent): CalendarEvent {
    const created: CalendarEvent = {
      allDay: false,
      ...event,
      id: nextId,
      version: 1,
      createdAt: FIXED_NOW,
      updatedAt: FIXED_NOW,
    };
    nextId += 1;
    store.set(created.id, created);
    return created;
  }

  initial.forEach(seed);

  function record(action: MockWrite["action"], event: CalendarEvent, editor: string) {
    const id = log.length + 1;
    const at = new Date(Date.parse(FIXED_NOW) + id * 1000).toISOString();
    log.push({ id, eventId: event.id, editor, action, eventTitle: event.title, at });
  }

  function newestFirst(): ChangeLogEntry[] {
    return [...log].reverse();
  }

  function changes(url: URL): Response {
    const raw = url.searchParams.get("limit");
    const limit = raw === null ? undefined : Number(raw);
    if (limit !== undefined && (!Number.isInteger(limit) || limit < 1)) {
      return errorResponse(400, "limit must be a positive integer");
    }
    const before = url.searchParams.get("before");
    const older = newestFirst().filter((entry) => before === null || entry.id < Number(before));
    return jsonResponse(200, { entries: older.slice(0, limit) });
  }

  function sortedEvents(): CalendarEvent[] {
    return [...store.values()].sort((a, b) => a.start.localeCompare(b.start) || a.id - b.id);
  }

  function list(url: URL): Response {
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");
    if (!from || !to) {
      return errorResponse(400, "from and to are required");
    }
    const overlapping = sortedEvents().filter((e) => e.start <= to && e.end >= from);
    return jsonResponse(200, { events: overlapping });
  }

  async function create(init: RequestInit | undefined): Promise<Response> {
    const body = await readBody(init);
    const parsed = eventInputSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(400, parsed.error.issues[0].message);
    }
    const editor = readEditor(body);
    const created = seed(parsed.data);
    writes.push({ action: "added", eventId: created.id, editor });
    record("added", created, editor);
    return jsonResponse(201, created);
  }

  async function update(id: number, init: RequestInit | undefined): Promise<Response> {
    const body = await readBody(init);
    const parsed = eventUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(400, parsed.error.issues[0].message);
    }
    const existing = store.get(id);
    if (!existing) {
      return errorResponse(404, `Event ${id} was not found`);
    }
    const editor = readEditor(body);
    const { version, ...fields } = parsed.data;
    if (version !== existing.version) {
      return errorResponse(409, `Event ${id} is at version ${existing.version}`, { current: existing });
    }
    const updated: CalendarEvent = { ...existing, ...fields, version: existing.version + 1 };
    store.set(id, updated);
    writes.push({ action: "edited", eventId: id, editor });
    record("edited", updated, editor);
    return jsonResponse(200, updated);
  }

  async function remove(id: number, init: RequestInit | undefined): Promise<Response> {
    const body = await readBody(init);
    const parsed = eventDeleteSchema.safeParse(body);
    if (!parsed.success) {
      return errorResponse(400, parsed.error.issues[0].message);
    }
    const existing = store.get(id);
    if (!existing) {
      return errorResponse(404, `Event ${id} was not found`);
    }
    if (parsed.data.version !== existing.version) {
      return errorResponse(409, `Event ${id} is at version ${existing.version}`, { current: existing });
    }
    store.delete(id);
    const editor = readEditor(body);
    writes.push({ action: "removed", eventId: id, editor });
    record("removed", existing, editor);
    return new Response(null, { status: 204 });
  }

  async function route(url: URL, init: RequestInit | undefined): Promise<Response> {
    const method = init?.method ?? "GET";
    if (url.pathname === "/api/events") {
      if (method === "GET") return list(url);
      if (method === "POST") return create(init);
    }
    if (url.pathname === "/api/change-log" && method === "GET") return changes(url);
    const match = /^\/api\/events\/(\d+)$/.exec(url.pathname);
    if (match) {
      const id = Number(match[1]);
      if (method === "GET") {
        const found = store.get(id);
        return found ? jsonResponse(200, found) : errorResponse(404, `Event ${id} was not found`);
      }
      if (method === "PUT") return update(id, init);
      if (method === "DELETE") return remove(id, init);
    }
    return errorResponse(404, "Route not found");
  }

  const mockFetch: typeof fetch = async (input, init) => {
    requests += 1;
    const forced = pending.shift();
    if (forced === "network") {
      throw new TypeError("Failed to fetch");
    }
    if (forced !== undefined) {
      return errorResponse(forced, `Forced ${forced}`);
    }
    const gate = stallGates.shift();
    if (gate) {
      await gate;
    }
    return route(requestUrl(input), init);
  };

  return {
    fetch: mockFetch,
    events: sortedEvents,
    seed,
    writes: () => [...writes],
    changeLog: newestFirst,
    requestCount: () => requests,
    failNext: (status = 500) => {
      pending.push(status);
    },
    stallNext: () => {
      let release: () => void = () => undefined;
      stallGates.push(new Promise<void>((resolve) => (release = resolve)));
      return release;
    },
    rateLimitNext: () => {
      pending.push(429);
    },
  };
}
