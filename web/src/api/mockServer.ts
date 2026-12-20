import {
  COLOUR_IDS,
  cameraRangeSchema,
  compareByStart,
  deviceInputSchema,
  eventDeleteSchema,
  eventInputSchema,
  eventRangeSchema,
  eventUpdateSchema,
  meUpdateSchema,
  nameInputSchema,
  nameUpdateSchema,
  occurrenceEventOn,
  occurrenceEventsInRange,
  occurrenceQuerySchema,
  planEventCreate,
  planEventDelete,
  planEventUpdate,
  recordOfNew,
  type AdminLogEntry,
  type AdminName,
  type AdminOverview,
  type CalendarEvent,
  type CameraItem,
  type ChangeLogEntry,
  type Colour,
  type DeviceSession,
  type ErrorCode,
  type EventRecord,
  type EventBody,
  type SeriesRecord,
  type SeriesTarget,
  type StoredEvent,
  type WriteRefusal,
} from "@calendar/shared";

/** A recorded write, with the name the server saved it under. */
export interface MockWrite {
  action: "added" | "edited" | "removed";
  eventId: number;
  editor: string;
}

/** Event fields a test supplies when seeding the store. A series needs a time zone. */
export type SeedEvent = Pick<CalendarEvent, "title" | "start" | "end"> &
  Partial<Pick<CalendarEvent, "allDay" | "people" | "timeZone" | "repeat" | "updatedBy">>;

/** The feed a test sets on the mock server. */
export type MockCamera = "off" | "unreadable" | { items: Record<string, CameraItem[]> };

export interface MockServer {
  /** Drop-in replacement for fetch: `vi.stubGlobal("fetch", server.fetch)`. */
  fetch: typeof fetch;
  /** Copy of the stored events, ordered by start then id: a series once, at its anchor. */
  events: () => CalendarEvent[];
  /** Adds an event at version 1 and returns it. */
  seed: (event: SeedEvent) => CalendarEvent;
  /** Every create, edit and delete the server accepted, in order. */
  writes: () => MockWrite[];
  /** Copy of the change log, newest first, as GET /api/change-log returns it. */
  changeLog: () => ChangeLogEntry[];
  /**
   * What the camera routes answer: "off" (the default), "unreadable" (503 `feed_unreadable`), or a feed
   * holding `items` by date, "YYYY-MM-DD". A date with no entry has no footage.
   */
  setCamera: (feed: MockCamera) => void;
  /** Every request to /api/camera, as "GET /path?query". Camera requests are not in `requests`. */
  cameraRequests: () => string[];
  /** The next camera request answers `status` (default 500), or fails like a network error. */
  failCameraNext: (status?: number | "network") => void;
  /** The next camera request waits until the returned function is called. */
  stallCameraNext: () => () => void;
  /** Number of requests received, including failed ones, but not camera requests. */
  requestCount: () => number;
  /** Every request received, as "METHOD /path", including failed ones. */
  requests: () => string[];
  /** The next request answers `status` (default 500), or fails like a network error. */
  failNext: (status?: number | "network") => void;
  /** The next request waits until the returned function is called. */
  stallNext: () => () => void;
  /** The next request answers 429. */
  rateLimitNext: () => void;
  /** A fetch that acts as another device registered to `name`. */
  fetchAs: (name: string) => typeof fetch;
  /** Names with their devices and the admin log, as GET /api/admin/overview returns them. */
  overview: () => AdminOverview;
  addName: (name: string, flags?: { isAdmin?: boolean; isDisabled?: boolean }) => void;
  setDisabled: (name: string, isDisabled: boolean) => void;
  setAdmin: (name: string, isAdmin: boolean) => void;
  /** Registers this browser to `name`, as an admin does from another device. */
  registerThisDevice: (name: string) => void;
  /** This browser is no longer known: removed by an admin, or its data was cleared. */
  forgetThisDevice: () => void;
  /** Adds another browser waiting for registration and returns its code. */
  addWaitingDevice: () => string;
}

const FIXED_NOW = "2030-01-01T00:00:00.000Z";
/** The names a mock server starts with. This browser is registered to the first, an admin. */
const SEED_NAMES = ["alice", "bob", "carol"];
/** The codes the design shows, handed out first. */
const DESIGN_CODES = ["K7M4QX", "R2D9WF", "H4T6PN"];
const CODE_LIFETIME_MS = 10 * 60_000;
const MAX_WRONG_CODES = 10;
const WRONG_CODE_WINDOW_MS = 10 * 60_000;
const ADMIN_LOG_LIMIT = 50;
const SESSION_PATH = "/api/device/session";
const WRITE_METHODS = ["POST", "PUT", "PATCH", "DELETE"];
const ERROR_CODES: Record<number, ErrorCode> = {
  400: "bad_request",
  401: "device_unregistered",
  403: "device_blocked",
  404: "not_found",
  409: "version_conflict",
  429: "rate_limited",
};

interface MockName {
  id: number;
  name: string;
  isAdmin: boolean;
  isDisabled: boolean;
  colour: Colour | null;
}

/** A waiting device has a code and no name; a registered one has a name and a label. */
interface MockDevice {
  id: number;
  nameId: number | undefined;
  label: string;
  code: string | undefined;
  codeExpiresAt: string | undefined;
  lastSeenAt: string | null;
}

/** A stored event as answered, with what only a series keeps beside it. */
interface MockEvent {
  event: CalendarEvent;
  removed: string[];
  localStart: number | null;
  localEnd: number | null;
}

/** The series a stored event is, or undefined when it does not repeat. */
function seriesOf({ event, removed, localStart, localEnd }: MockEvent): SeriesRecord | undefined {
  const { title, start, end, allDay, timeZone, people, repeat } = event;
  if (repeat === null || timeZone === null || localStart === null) return undefined;
  return { title, start, end, allDay, timeZone, people, repeat, removed, localStart, localEnd };
}

function storedOf(entry: MockEvent): StoredEvent {
  return seriesOf(entry) ?? { repeat: null, people: entry.event.people };
}

/** Who sends a request: wrong codes are counted by `key`, and a write is saved under the name. */
interface Caller {
  key: string;
  name: MockName;
}

function codeForStatus(status: number): ErrorCode {
  return ERROR_CODES[status] ?? "internal";
}

function jsonResponse(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function errorResponse(status: number, message: string, extra: object = {}): Response {
  return jsonResponse(status, { error: { code: codeForStatus(status), message }, ...extra });
}

/** An error whose code the status alone does not say. */
function codedResponse(status: number, code: ErrorCode, message: string, headers?: Record<string, string>): Response {
  return jsonResponse(status, { error: { code, message } }, headers);
}

/** The same status and message form as the real server gives a refused write. */
function refusedResponse({ field, reason }: WriteRefusal): Response {
  return errorResponse(400, `${field}: ${reason}`);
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

/**
 * In-memory fake of the /api routes. It applies the same version rule as the real server: an
 * edit or delete whose version differs from the stored one gets 409 with the stored event as
 * `current`. Devices, names and the admin routes refuse what the real server refuses.
 */
export function createMockServer(initial: SeedEvent[] = []): MockServer {
  const store = new Map<number, MockEvent>();
  const writes: MockWrite[] = [];
  const log: ChangeLogEntry[] = [];
  const names: MockName[] = [];
  const devices: MockDevice[] = [];
  const adminLog: AdminLogEntry[] = [];
  /** Per caller, the window that started at its first wrong code. */
  const wrongCodes = new Map<string, { count: number; endsAt: number }>();
  const stallGates: Array<Promise<void>> = [];
  const pending: Array<"network" | number> = [];
  const received: string[] = [];
  const cameraReceived: string[] = [];
  const cameraPending: Array<"network" | number> = [];
  const cameraGates: Array<Promise<void>> = [];
  let camera: MockCamera = "off";
  let nextId = 1;
  let nextDeviceId = 1;
  let codeCount = 0;
  /** The device this browser's cookie names; undefined until it has one. */
  let thisDeviceId: number | undefined;

  /** Stores the record as a new event, or over the event `id` with its version raised. */
  function save(record: EventRecord, edit: Partial<CalendarEvent>, id = nextId): CalendarEvent {
    const { removed, localStart, localEnd, ...fields } = record;
    const old = store.get(id)?.event;
    const event: CalendarEvent = {
      createdAt: FIXED_NOW,
      updatedAt: FIXED_NOW,
      updatedBy: null,
      ...old,
      ...fields,
      ...edit,
      id,
      occurrenceDate: null,
      version: old ? old.version + 1 : 1,
    };
    if (!old) nextId += 1;
    store.set(id, { event, removed, localStart, localEnd });
    return event;
  }

  function seed({ updatedBy = null, ...event }: SeedEvent): CalendarEvent {
    const fields = { allDay: false, people: [], timeZone: null, repeat: null, ...event };
    const { timeZone, repeat } = fields;
    if (repeat === null) {
      // A one-off may have no zone, as one from before zones were stored.
      return save({ ...fields, timeZone: timeZone as string, removed: [], localStart: null, localEnd: null }, { updatedBy });
    }
    if (timeZone === null) throw new Error("mock server: a seeded series needs a timeZone");
    const record = recordOfNew({ ...fields, timeZone });
    if (!record) throw new Error("mock server: the seeded rule gives no date");
    return save(record, { updatedBy });
  }

  function findName(name: string): MockName {
    const found = names.find((entry) => entry.name === name);
    if (!found) throw new Error(`mock server has no name "${name}"`);
    return found;
  }

  function addName(name: string, flags: { isAdmin?: boolean; isDisabled?: boolean } = {}): MockName {
    const added = { id: names.length + 1, name, isAdmin: false, isDisabled: false, colour: COLOUR_IDS[names.length] ?? null, ...flags };
    names.push(added);
    return added;
  }

  function nextCode(): string {
    // The later codes keep to characters the real alphabet has.
    const code = DESIGN_CODES[codeCount] ?? `ZZZ${String(codeCount).padStart(3, "0").replace(/[01]/g, "A")}`;
    codeCount += 1;
    return code;
  }

  function giveCode(device: MockDevice): void {
    device.code = nextCode();
    device.codeExpiresAt = new Date(Date.now() + CODE_LIFETIME_MS).toISOString();
  }

  function addDevice(): MockDevice {
    const device = addBlankDevice();
    giveCode(device);
    return device;
  }

  /** A device with no code yet, for one that is registered straight away. */
  function addBlankDevice(): MockDevice {
    const device: MockDevice = { id: nextDeviceId, nameId: undefined, label: "", code: undefined, codeExpiresAt: undefined, lastSeenAt: null };
    nextDeviceId += 1;
    devices.push(device);
    return device;
  }

  function register(device: MockDevice, nameId: number, label: string): void {
    Object.assign(device, { nameId, label, code: undefined, codeExpiresAt: undefined });
  }

  function thisDevice(): MockDevice | undefined {
    return devices.find((device) => device.id === thisDeviceId);
  }

  function registerThisDevice(name: string): void {
    const nameId = findName(name).id;
    const device = thisDevice() ?? addBlankDevice();
    register(device, nameId, "This browser");
    thisDeviceId = device.id;
  }

  function dropDevice(id: number): void {
    const index = devices.findIndex((device) => device.id === id);
    if (index >= 0) devices.splice(index, 1);
    if (id === thisDeviceId) thisDeviceId = undefined;
  }

  function ownerOf(device: MockDevice | undefined): MockName | undefined {
    return names.find((entry) => entry.id === device?.nameId);
  }

  function readSession(device: MockDevice): DeviceSession {
    const owner = ownerOf(device);
    if (!owner) {
      if (device.codeExpiresAt! <= new Date().toISOString()) giveCode(device);
      return { status: "pending", code: device.code!, expiresAt: device.codeExpiresAt! };
    }
    return registeredState(owner);
  }

  function registeredState(owner: MockName): DeviceSession {
    if (owner.isDisabled) return { status: "blocked" };
    return {
      status: "registered",
      nameId: owner.id,
      name: owner.name,
      isAdmin: owner.isAdmin,
      names: names.map(({ id, name, isDisabled, colour }) => ({ id, name, isDisabled, colour })),
    };
  }

  function session(): Response {
    const device = thisDevice() ?? addDevice();
    thisDeviceId = device.id;
    device.lastSeenAt = new Date().toISOString();
    return jsonResponse(200, readSession(device));
  }

  /** The caller, or the refusal an unregistered or blocked device gets. */
  function identify(owner: MockName | undefined, key: string): Caller | Response {
    if (!owner) return codedResponse(401, "device_unregistered", "This device is not registered");
    if (owner.isDisabled) return codedResponse(403, "device_blocked", "The name on this device has been disabled");
    return { key, name: owner };
  }

  function identifyThisDevice(): Caller | Response {
    const device = thisDevice();
    if (device) device.lastSeenAt = new Date().toISOString();
    return identify(ownerOf(device), `device:${thisDeviceId}`);
  }

  function record(
    action: MockWrite["action"],
    { id: eventId, title }: Pick<CalendarEvent, "id" | "title">,
    editor: string,
    { scope, occurrenceDate }: SeriesTarget = {},
  ) {
    const id = log.length + 1;
    const at = new Date(Date.parse(FIXED_NOW) + id * 1000).toISOString();
    writes.push({ action, eventId, editor });
    const target = { scope: scope ?? null, occurrenceDate: occurrenceDate ?? null };
    log.push({ id, eventId, editor, action, eventTitle: title, at, ...target });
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
    return [...store.values()].map((entry) => entry.event).sort(compareByStart);
  }

  function list(url: URL): Response {
    const parsed = eventRangeSchema.safeParse(Object.fromEntries(url.searchParams));
    if (!parsed.success) {
      return errorResponse(400, parsed.error.issues[0].message);
    }
    const { from, to } = parsed.data;
    const found = [...store.values()].flatMap((entry) => {
      const series = seriesOf(entry);
      if (series) return occurrenceEventsInRange(entry.event, series, from, to);
      const { start, end } = entry.event;
      return start <= to && (end ?? start) >= from ? [entry.event] : [];
    });
    return jsonResponse(200, { events: found.sort(compareByStart) });
  }

  function read(id: number, url: URL): Response {
    const query = occurrenceQuerySchema.safeParse(Object.fromEntries(url.searchParams));
    if (!query.success) {
      return errorResponse(400, query.error.issues[0].message);
    }
    const entry = store.get(id);
    const { occurrenceDate } = query.data;
    let found = entry?.event;
    if (entry && occurrenceDate !== undefined) {
      const series = seriesOf(entry);
      found = series && occurrenceEventOn(entry.event, series, occurrenceDate);
    }
    return found ? jsonResponse(200, found) : errorResponse(404, `Event ${id} was not found`);
  }

  async function create(init: RequestInit | undefined, editor: MockName): Promise<Response> {
    const parsed = eventInputSchema.safeParse(await readBody(init));
    if (!parsed.success) {
      return errorResponse(400, parsed.error.issues[0].message);
    }
    const plan = planEventCreate(parsed.data, names);
    if (!plan.ok) return refusedResponse(plan);
    const created = save(plan.record, { updatedBy: editor.id });
    record("added", created, editor.name);
    return jsonResponse(201, created);
  }

  /** The event a write is for, or the refusal when it is gone or the version is stale. */
  function findAt(id: number, version: number): MockEvent | Response {
    const entry = store.get(id);
    if (!entry) {
      return errorResponse(404, `Event ${id} was not found`);
    }
    const current = entry.event;
    if (version !== current.version) {
      return errorResponse(409, `Event ${id} is at version ${current.version}`, { current });
    }
    return entry;
  }

  async function update(id: number, init: RequestInit | undefined, editor: MockName): Promise<Response> {
    const parsed = eventUpdateSchema.safeParse(await readBody(init));
    if (!parsed.success) {
      return errorResponse(400, parsed.error.issues[0].message);
    }
    const found = findAt(id, parsed.data.version);
    if (found instanceof Response) return found;
    const plan = planEventUpdate(storedOf(found), parsed.data, names);
    if (!plan.ok) return refusedResponse(plan);

    const edit = { updatedBy: editor.id, updatedAt: FIXED_NOW };
    let changed: CalendarEvent | undefined;
    if (plan.series) {
      changed = save(plan.series, plan.isSeriesEdited ? edit : {}, id);
    } else {
      store.delete(id);
    }
    const added = plan.added && save(plan.added, edit);
    const { scope, occurrenceDate, title } = parsed.data;
    record("edited", { id, title }, editor.name, { scope, occurrenceDate });
    return jsonResponse(200, added ?? changed ?? emptiedSeries(found.event, parsed.data, edit));
  }

  /** The answer to a change that left a series no date, so that nothing of it is stored. */
  function emptiedSeries(
    before: CalendarEvent,
    { title, start, end, allDay, timeZone, people, repeat }: EventBody,
    edit: Partial<CalendarEvent>,
  ): CalendarEvent {
    const fields = { title, start, end, allDay, timeZone, people, repeat };
    return { ...before, ...fields, ...edit, version: before.version + 1 };
  }

  async function remove(id: number, init: RequestInit | undefined, editor: MockName): Promise<Response> {
    const parsed = eventDeleteSchema.safeParse(await readBody(init));
    if (!parsed.success) {
      return errorResponse(400, parsed.error.issues[0].message);
    }
    const found = findAt(id, parsed.data.version);
    if (found instanceof Response) return found;
    const plan = planEventDelete(storedOf(found), parsed.data);
    if (!plan.ok) return refusedResponse(plan);

    if (plan.series) {
      save(plan.series, {}, id);
    } else {
      store.delete(id);
    }
    record("removed", found.event, editor.name, parsed.data);
    return new Response(null, { status: 204 });
  }

  function overview(): AdminOverview {
    const listed: AdminName[] = names.map((name) => ({
      ...name,
      devices: devices
        .filter((device) => device.nameId === name.id)
        .map((device) => ({ id: device.id, label: device.label, lastSeenAt: device.lastSeenAt })),
    }));
    return { names: listed, log: [...adminLog].reverse().slice(0, ADMIN_LOG_LIMIT) };
  }

  function logAdmin(caller: Caller, action: AdminLogEntry["action"], target: string): void {
    const at = new Date().toISOString();
    adminLog.push({ id: adminLog.length + 1, actor: caller.name.name, action, target, at });
  }

  function createName(body: unknown, caller: Caller): Response {
    const parsed = nameInputSchema.safeParse(body);
    if (!parsed.success) return errorResponse(400, parsed.error.issues[0].message);
    const wanted = parsed.data.name.toLowerCase();
    if (names.some((entry) => entry.name.toLowerCase() === wanted)) {
      return codedResponse(409, "name_taken", "That name already exists");
    }
    const added = addName(parsed.data.name, { isAdmin: parsed.data.isAdmin });
    logAdmin(caller, "name_added", added.name);
    return jsonResponse(201, { ...added, devices: [] });
  }

  function changeName(id: number, body: unknown, caller: Caller): Response {
    const parsed = nameUpdateSchema.safeParse(body);
    if (!parsed.success) return errorResponse(400, parsed.error.issues[0].message);
    const found = names.find((entry) => entry.id === id);
    if (!found) return codedResponse(404, "not_found", `Name ${id} was not found`);
    const { isAdmin, isDisabled } = parsed.data;
    if (id === caller.name.id && (isDisabled === true || isAdmin === false)) {
      return codedResponse(403, "own_name", "Another admin sets your access");
    }
    if (isAdmin !== undefined && isAdmin !== found.isAdmin) {
      found.isAdmin = isAdmin;
      logAdmin(caller, isAdmin ? "admin_given" : "admin_removed", found.name);
    }
    if (isDisabled !== undefined && isDisabled !== found.isDisabled) {
      found.isDisabled = isDisabled;
      logAdmin(caller, isDisabled ? "name_disabled" : "name_enabled", found.name);
    }
    return jsonResponse(200, overview().names.find((entry) => entry.id === id));
  }

  function changeOwnProfile(body: unknown, caller: Caller): Response {
    const parsed = meUpdateSchema.safeParse(body);
    if (!parsed.success) return errorResponse(400, parsed.error.issues[0].message);
    const { name, colour } = parsed.data;
    const own = caller.name;
    const others = names.filter((entry) => entry.id !== own.id);
    if (colour !== undefined) {
      const taken = others.flatMap((entry) => (entry.colour === null ? [] : [entry.colour]));
      if (taken.includes(colour)) {
        const body = { error: { code: "colour_taken", message: "That colour is taken" }, takenColours: taken };
        return jsonResponse(409, body);
      }
    }
    if (name !== undefined && name !== own.name) {
      if (others.some((entry) => entry.name.toLowerCase() === name.toLowerCase())) {
        return codedResponse(409, "name_taken", "That name already exists");
      }
      logAdmin(caller, "name_renamed", `${own.name} to ${name}`);
      own.name = name;
    }
    if (colour !== undefined) own.colour = colour;
    return jsonResponse(200, registeredState(own));
  }

  function claimDevice(body: unknown, caller: Caller): Response {
    const parsed = deviceInputSchema.safeParse(body);
    if (!parsed.success) return errorResponse(400, parsed.error.issues[0].message);
    const time = Date.now();
    const current = wrongCodes.get(caller.key);
    const window = current && current.endsAt > time ? current : undefined;
    if (window && window.count >= MAX_WRONG_CODES) {
      const retryAfter = String(Math.ceil((window.endsAt - time) / 1000));
      return codedResponse(429, "code_attempts", "Too many wrong codes, try again later", { "Retry-After": retryAfter });
    }
    const owner = names.find((entry) => entry.id === parsed.data.nameId);
    if (!owner || owner.isDisabled) {
      return errorResponse(400, "nameId: must be a name that exists and is not disabled");
    }
    const code = parsed.data.code.replace(/[\s-]/g, "").toUpperCase();
    const now = new Date(time).toISOString();
    const device = devices.find((entry) => entry.code === code && entry.codeExpiresAt! > now);
    if (!device) {
      const endsAt = window?.endsAt ?? time + WRONG_CODE_WINDOW_MS;
      wrongCodes.set(caller.key, { endsAt, count: (window?.count ?? 0) + 1 });
      return codedResponse(400, "code_invalid", "No device is showing that code");
    }
    register(device, owner.id, parsed.data.label);
    logAdmin(caller, "device_registered", `${device.label} to ${owner.name}`);
    return jsonResponse(201, { id: device.id, label: device.label, lastSeenAt: device.lastSeenAt });
  }

  function deleteRegisteredDevice(id: number, caller: Caller): Response {
    const found = devices.find((device) => device.id === id && device.nameId !== undefined);
    if (!found) return codedResponse(404, "not_found", `Device ${id} was not found`);
    dropDevice(id);
    logAdmin(caller, "device_removed", found.label);
    return new Response(null, { status: 204 });
  }

  function cameraAnswer(url: URL): Response {
    if (camera === "unreadable") return codedResponse(503, "feed_unreadable", "The camera folder cannot be read");
    if (url.pathname === "/api/camera/items") {
      const date = url.searchParams.get("date") ?? "";
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return errorResponse(400, "date: must be a date");
      return jsonResponse(200, camera === "off" ? { state: "off" } : { state: "ok", items: camera.items[date] ?? [] });
    }
    const range = cameraRangeSchema.safeParse(Object.fromEntries(url.searchParams));
    if (!range.success) return errorResponse(400, range.error.issues[0].message);
    if (camera === "off") return jsonResponse(200, { state: "off" });
    const { from, to } = range.data;
    const { items } = camera;
    const days = Object.keys(items)
      .filter((date) => date >= from && date <= to && items[date].length > 0)
      .sort();
    return jsonResponse(200, { state: "ok", days });
  }

  async function admin(path: string, method: string, init: RequestInit | undefined, caller: Caller): Promise<Response> {
    if (!caller.name.isAdmin) return codedResponse(403, "admin_required", "Only an admin can do this");
    if (path === "/api/admin/overview" && method === "GET") return jsonResponse(200, overview());
    if (path === "/api/admin/names" && method === "POST") return createName(await readBody(init), caller);
    if (path === "/api/admin/devices" && method === "POST") return claimDevice(await readBody(init), caller);
    const name = /^\/api\/admin\/names\/(\d+)$/.exec(path);
    if (name && method === "PATCH") return changeName(Number(name[1]), await readBody(init), caller);
    const device = /^\/api\/admin\/devices\/(\d+)$/.exec(path);
    if (device && method === "DELETE") return deleteRegisteredDevice(Number(device[1]), caller);
    return errorResponse(404, "Route not found");
  }

  async function route(url: URL, init: RequestInit | undefined, who: () => Caller | Response): Promise<Response> {
    const method = init?.method ?? "GET";
    const mediaType = new Headers(init?.headers).get("content-type")?.split(";")[0].trim().toLowerCase();
    if (WRITE_METHODS.includes(method) && mediaType !== "application/json") {
      return errorResponse(400, "content-type: must be application/json");
    }
    if (url.pathname === SESSION_PATH && method === "POST") return session();
    const caller = who();
    if (caller instanceof Response) return caller;
    if (url.pathname.startsWith("/api/admin/")) return admin(url.pathname, method, init, caller);
    const editor = caller.name;
    if (url.pathname === "/api/me" && method === "PATCH") return changeOwnProfile(await readBody(init), caller);
    if (url.pathname === "/api/events") {
      if (method === "GET") return list(url);
      if (method === "POST") return create(init, editor);
    }
    if (url.pathname === "/api/change-log" && method === "GET") return changes(url);
    const isCameraRoute = url.pathname === "/api/camera/items" || url.pathname === "/api/camera/days";
    if (isCameraRoute && method === "GET") return cameraAnswer(url);
    const match = /^\/api\/events\/(\d+)$/.exec(url.pathname);
    if (match) {
      const id = Number(match[1]);
      if (method === "GET") return read(id, url);
      if (method === "PUT") return update(id, init, editor);
      if (method === "DELETE") return remove(id, init, editor);
    }
    return errorResponse(404, "Route not found");
  }

  /** A camera request has its own record and its own forced answers, so it never takes one meant for the calendar. */
  async function cameraFetch(url: URL, init: RequestInit | undefined, who: () => Caller | Response): Promise<Response> {
    cameraReceived.push(`${init?.method ?? "GET"} ${url.pathname}${url.search}`);
    const forced = cameraPending.shift();
    if (forced === "network") {
      throw new TypeError("Failed to fetch");
    }
    if (forced !== undefined) {
      return errorResponse(forced, `Forced ${forced}`);
    }
    const gate = cameraGates.shift();
    if (gate) {
      await gate;
    }
    return route(url, init, who);
  }

  function fetchWith(who: () => Caller | Response): typeof fetch {
    return async (input, init) => {
      const url = requestUrl(input);
      if (url.pathname.startsWith("/api/camera/")) {
        return cameraFetch(url, init, who);
      }
      received.push(`${init?.method ?? "GET"} ${url.pathname}`);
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
      return route(url, init, who);
    };
  }

  initial.forEach(seed);
  SEED_NAMES.forEach((name, index) => addName(name, { isAdmin: index === 0 }));
  registerThisDevice(SEED_NAMES[0]);

  return {
    fetch: fetchWith(identifyThisDevice),
    events: sortedEvents,
    seed,
    writes: () => [...writes],
    changeLog: newestFirst,
    setCamera: (feed) => {
      camera = feed;
    },
    cameraRequests: () => [...cameraReceived],
    failCameraNext: (status = 500) => {
      cameraPending.push(status);
    },
    stallCameraNext: () => {
      let release: () => void = () => undefined;
      cameraGates.push(new Promise<void>((resolve) => (release = resolve)));
      return release;
    },
    requestCount: () => received.length,
    requests: () => [...received],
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
    fetchAs: (name) => {
      const owner = findName(name);
      return fetchWith(() => identify(owner, `name:${name}`));
    },
    overview,
    addName: (name, flags) => {
      addName(name, flags);
    },
    setDisabled: (name, isDisabled) => {
      findName(name).isDisabled = isDisabled;
    },
    setAdmin: (name, isAdmin) => {
      findName(name).isAdmin = isAdmin;
    },
    registerThisDevice,
    forgetThisDevice: () => {
      if (thisDeviceId !== undefined) dropDevice(thisDeviceId);
    },
    addWaitingDevice: () => addDevice().code!,
  };
}
