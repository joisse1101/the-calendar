import { z } from "zod";

export * from "./repeat.js";
export * from "./seriesWrites.js";

export const TITLE_MAX_LENGTH = 200;
export const NAME_MAX_LENGTH = 60;
export const LABEL_MAX_LENGTH = 60;
/** A security code as typed: 6 characters, with room for a hyphen and spaces. */
export const CODE_INPUT_MAX_LENGTH = 16;
/** The most name ids one write may send in `people`. */
export const PEOPLE_MAX_COUNT = 100;

const dateTimeSchema = z.iso.datetime();

const nameIdSchema = z.number().int().positive();

/** Whether `zone` is a time zone name the runtime knows, and not a bare offset. */
export function isTimeZone(zone: string): boolean {
  // Newer runtimes also take an offset such as "+01:00", which names no zone.
  if (/^[+-]/.test(zone)) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return true;
  } catch (error: unknown) {
    if (error instanceof RangeError) return false;
    throw error;
  }
}

const eventFieldsShape = {
  title: z.string().min(1).max(TITLE_MAX_LENGTH),
  start: dateTimeSchema,
  /** Required, so that leaving it out cannot mean "no end". */
  end: dateTimeSchema.nullable(),
  allDay: z.boolean().default(false),
  timeZone: z.string().refine(isTimeZone, { message: "must be an IANA time zone name", abort: true }),
  /** Name ids; empty means Everyone. Required, so that leaving it out cannot mean Everyone. */
  people: z.array(nameIdSchema).max(PEOPLE_MAX_COUNT),
};

const endRule = {
  message: "end must be later than a timed start on the same day, or not before an all-day start",
  path: ["end"],
};

/** The calendar day of an instant in a time zone, in a form that can be compared. */
function dayInZone(instant: number, timeZone: string): string {
  const format = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "numeric", day: "numeric" });
  return format.format(instant);
}

interface EventRange {
  start: string;
  end: string | null;
  allDay: boolean;
  timeZone: string;
}

function isEndValid({ start, end, allDay, timeZone }: EventRange): boolean {
  if (end === null) return true;
  const startTime = Date.parse(start);
  const endTime = Date.parse(end);
  // A value that is no date-time is reported by its own field.
  if (Number.isNaN(startTime) || Number.isNaN(endTime)) return true;
  if (allDay) return endTime >= startTime;
  return endTime > startTime && dayInZone(startTime, timeZone) === dayInZone(endTime, timeZone);
}

/** Body of POST /api/events. */
export const eventInputSchema = z.object(eventFieldsShape).refine(isEndValid, endRule);

/** Body of PUT /api/events/:id. */
export const eventUpdateSchema = z
  .object({
    ...eventFieldsShape,
    version: z.number().int().min(1),
  })
  .refine(isEndValid, endRule);

/** Body of DELETE /api/events/:id. */
export const eventDeleteSchema = z.object({
  version: z.number().int().min(1),
});

export const eventSchema = z.object({
  id: z.number().int(),
  title: z.string(),
  start: z.string(),
  end: z.string().nullable(),
  allDay: z.boolean(),
  /** The zone the event was written in; null for an event from before it was stored. */
  timeZone: z.string().nullable(),
  /** Name ids in ascending order; empty means Everyone. */
  people: z.array(nameIdSchema),
  version: z.number().int(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

/** Body of GET /api/events. */
export const eventListBodySchema = z.object({ events: z.array(eventSchema) });

export const changeActionSchema = z.enum(["added", "edited", "removed"]);

export const changeLogEntrySchema = z.object({
  id: z.number().int(),
  eventId: z.number().int(),
  editor: z.string(),
  action: changeActionSchema,
  eventTitle: z.string(),
  at: z.string(),
});

/** A name as a registered device is told about it. */
export const sessionNameSchema = z.object({
  id: nameIdSchema,
  name: z.string(),
  isDisabled: z.boolean(),
});

/** Body of the answer to POST /api/device/session. */
export const deviceSessionSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("pending"),
    /** 6 characters without the hyphen. */
    code: z.string(),
    expiresAt: z.string(),
  }),
  z.object({ status: z.literal("blocked") }),
  z.object({
    status: z.literal("registered"),
    nameId: nameIdSchema,
    name: z.string(),
    isAdmin: z.boolean(),
    /** Every name, disabled ones included, in id order. */
    names: z.array(sessionNameSchema),
  }),
]);

/** A registered device as the admin page lists it. */
export const adminDeviceSchema = z.object({
  id: z.number().int(),
  label: z.string(),
  lastSeenAt: z.string().nullable(),
});

export const adminNameSchema = z.object({
  id: z.number().int(),
  name: z.string(),
  isAdmin: z.boolean(),
  isDisabled: z.boolean(),
  devices: z.array(adminDeviceSchema),
});

export const adminActionSchema = z.enum([
  "name_added",
  "name_disabled",
  "name_enabled",
  "admin_given",
  "admin_removed",
  "device_registered",
  "device_removed",
]);

export const adminLogEntrySchema = z.object({
  id: z.number().int(),
  actor: z.string(),
  action: adminActionSchema,
  /** A name, a device label, or "<label> to <name>" for a registration. */
  target: z.string(),
  at: z.string(),
});

/** Body of GET /api/admin/overview: names in the order added, log newest first. */
export const adminOverviewSchema = z.object({
  names: z.array(adminNameSchema),
  log: z.array(adminLogEntrySchema),
});

/** Body of POST /api/admin/names. */
export const nameInputSchema = z.object({
  name: z.string().trim().min(1).max(NAME_MAX_LENGTH),
  isAdmin: z.boolean().default(false),
});

/** Body of PATCH /api/admin/names/:id. */
export const nameUpdateSchema = z
  .object({ isAdmin: z.boolean().optional(), isDisabled: z.boolean().optional() })
  .refine((update) => (update.isAdmin === undefined) !== (update.isDisabled === undefined), {
    message: "send exactly one of isAdmin and isDisabled",
  });

/** Body of POST /api/admin/devices. */
export const deviceInputSchema = z.object({
  code: z.string().trim().min(1).max(CODE_INPUT_MAX_LENGTH),
  label: z.string().trim().min(1).max(LABEL_MAX_LENGTH),
  nameId: z.number().int().min(1),
});

export const errorCodeSchema = z.enum([
  "bad_request",
  "not_found",
  "version_conflict",
  "rate_limited",
  "device_unregistered",
  "device_blocked",
  "admin_required",
  "own_name",
  "name_taken",
  "code_invalid",
  "code_attempts",
  "internal",
]);

export const errorBodySchema = z.object({
  error: z.object({
    code: errorCodeSchema,
    message: z.string(),
  }),
});

export type EventInput = z.output<typeof eventInputSchema>;
export type EventUpdate = z.output<typeof eventUpdateSchema>;
export type EventDelete = z.output<typeof eventDeleteSchema>;
export type CalendarEvent = z.infer<typeof eventSchema>;
export type ChangeAction = z.infer<typeof changeActionSchema>;
export type ChangeLogEntry = z.infer<typeof changeLogEntrySchema>;
export type SessionName = z.infer<typeof sessionNameSchema>;
export type DeviceSession = z.infer<typeof deviceSessionSchema>;
export type AdminDevice = z.infer<typeof adminDeviceSchema>;
export type AdminName = z.infer<typeof adminNameSchema>;
export type AdminAction = z.infer<typeof adminActionSchema>;
export type AdminLogEntry = z.infer<typeof adminLogEntrySchema>;
export type AdminOverview = z.infer<typeof adminOverviewSchema>;
export type NameInput = z.output<typeof nameInputSchema>;
export type NameUpdate = z.output<typeof nameUpdateSchema>;
export type DeviceInput = z.output<typeof deviceInputSchema>;
export type ErrorCode = z.infer<typeof errorCodeSchema>;
export type ErrorBody = z.infer<typeof errorBodySchema>;

export type NormalisedPeople = { ok: true; people: number[] } | { ok: false; reason: string };

function isSameList(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((id, index) => id === b[index]);
}

/**
 * The list of name ids to store for a submitted one, where an empty list means Everyone.
 * `stored` is what the event already has, in ascending order; none for a new event. A list equal
 * to it is kept, so an edit of other fields never changes who the event is for. Otherwise an
 * unknown id and a newly added disabled name are refused, and exactly all enabled names become
 * Everyone.
 */
export function normalisePeople(
  submitted: readonly number[],
  stored: readonly number[],
  names: readonly Pick<SessionName, "id" | "isDisabled">[],
): NormalisedPeople {
  const people = [...new Set(submitted)].sort((a, b) => a - b);
  if (isSameList(people, stored)) return { ok: true, people };

  for (const id of people) {
    const name = names.find((entry) => entry.id === id);
    if (!name) return { ok: false, reason: `there is no name with id ${id}` };
    if (name.isDisabled && !stored.includes(id)) {
      return { ok: false, reason: `the name with id ${id} is disabled` };
    }
  }

  const enabled = names.filter((entry) => !entry.isDisabled).map((entry) => entry.id);
  const isEveryone = isSameList(people, enabled.sort((a, b) => a - b));
  return { ok: true, people: isEveryone ? [] : people };
}
