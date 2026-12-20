import { z } from "zod";
import { isSeriesDate, occurrencesInRange, occurrenceTimes, repeatRuleSchema, toLocal } from "./repeat.js";
import {
  planDelete,
  planUpdate,
  recordOfNew,
  seriesScopeSchema,
  type EventBody,
  type EventRecord,
  type PlanField,
  type SeriesRecord,
  type SeriesTarget,
  type UpdatedSeries,
} from "./seriesWrites.js";

export * from "./camera.js";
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

/** The twelve colours a person can hold, in the order they are handed out by default. */
export const COLOUR_IDS = [
  "blue",
  "purple",
  "coral",
  "lime",
  "pink",
  "teal",
  "amber",
  "green",
  "red",
  "indigo",
  "brown",
  "slate",
] as const;

export const colourSchema = z.enum(COLOUR_IDS);

/** A person's name as typed: trimmed, 1 to 60 characters. */
const nameTextSchema = z.string().trim().min(1).max(NAME_MAX_LENGTH);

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
  /** Required, so that leaving it out cannot mean "does not repeat". */
  repeat: repeatRuleSchema.nullable(),
};

/** Which part of a series a change or a delete is for; a one-off takes neither. */
const seriesTargetShape = {
  scope: seriesScopeSchema.optional(),
  occurrenceDate: z.iso.date().optional(),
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

/** Whether a new event's rule, if it has one, gives a date from its local start date on. */
function doesRuleGiveDate(body: Parameters<typeof recordOfNew>[0]): boolean {
  // A value another field refuses is reported by that field.
  const isReadable = !Number.isNaN(Date.parse(body.start)) && repeatRuleSchema.safeParse(body.repeat).success;
  return !isReadable || recordOfNew(body) !== null;
}

const noDateRule = { message: "the rule gives no date", path: ["repeat"] };

/** The fields of an event, with their end checked; whether the rule gives a date is not. */
export const eventFieldsSchema = z.object(eventFieldsShape).refine(isEndValid, endRule);

/** Body of POST /api/events. */
export const eventInputSchema = eventFieldsSchema.refine(doesRuleGiveDate, noDateRule);

/**
 * Body of PUT /api/events/:id. Whether its rule gives a date is checked by `planEventUpdate`, after
 * the version, so that a stale change is a clash whatever its rule.
 */
export const eventUpdateSchema = z
  .object({
    ...eventFieldsShape,
    ...seriesTargetShape,
    version: z.number().int().min(1),
  })
  .refine(isEndValid, endRule);

/** Body of DELETE /api/events/:id. */
export const eventDeleteSchema = z.object({
  version: z.number().int().min(1),
  ...seriesTargetShape,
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
  /** The rule of a series, or null for an event that does not repeat. */
  repeat: repeatRuleSchema.nullable(),
  /** The date of the series this is, in its zone; null when the answer is not one occurrence. */
  occurrenceDate: z.string().nullable(),
  /** Name id of the last editor; null when no log entry told who it was. */
  updatedBy: nameIdSchema.nullable(),
  /** The series' version on each of its occurrences. */
  version: z.number().int(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

/** The longest range GET /api/events answers. The page asks for at most 42 days. */
export const RANGE_MAX_DAYS = 100;
const RANGE_MAX_MS = RANGE_MAX_DAYS * 86_400_000;

/** Query of GET /api/events. */
export const eventRangeSchema = z
  .object({ from: dateTimeSchema, to: dateTimeSchema })
  .refine(({ from, to }) => !(Date.parse(to) - Date.parse(from) > RANGE_MAX_MS), {
    message: `the range must be at most ${RANGE_MAX_DAYS} days`,
    path: ["to"],
  });

/** Query of the camera days route: from and to as dates, at most RANGE_MAX_DAYS apart. */
export const cameraRangeSchema = z
  .object({ from: z.iso.date(), to: z.iso.date() })
  .refine(({ from, to }) => !(Date.parse(to) - Date.parse(from) > RANGE_MAX_MS), {
    message: `the range must be at most ${RANGE_MAX_DAYS} days`,
    path: ["to"],
  });
export type CameraRange = z.infer<typeof cameraRangeSchema>;

/** Query of GET /api/events/:id. */
export const occurrenceQuerySchema = z.object({ occurrenceDate: z.iso.date().optional() });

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
  /** The part of a series the action was for; both null for a one-off. */
  scope: seriesScopeSchema.nullable(),
  occurrenceDate: z.string().nullable(),
});

/** A name as a registered device is told about it. */
export const sessionNameSchema = z.object({
  id: nameIdSchema,
  name: z.string(),
  isDisabled: z.boolean(),
  /** Null for a name that came after all twelve colours were held. */
  colour: colourSchema.nullable(),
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
  colour: colourSchema.nullable(),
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
  "name_renamed",
]);

export const adminLogEntrySchema = z.object({
  id: z.number().int(),
  actor: z.string(),
  action: adminActionSchema,
  /** A name, a device label, "<label> to <name>" for a registration, or "<old> to <new>" for a rename. */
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
  name: nameTextSchema,
  isAdmin: z.boolean().default(false),
});

/** Body of PATCH /api/admin/names/:id. */
export const nameUpdateSchema = z
  .object({ isAdmin: z.boolean().optional(), isDisabled: z.boolean().optional() })
  .refine((update) => (update.isAdmin === undefined) !== (update.isDisabled === undefined), {
    message: "send exactly one of isAdmin and isDisabled",
  });

/** Body of PATCH /api/me: the device's own name and colour; send at least one. */
export const meUpdateSchema = z
  .object({ name: nameTextSchema.optional(), colour: colourSchema.optional() })
  .refine((update) => update.name !== undefined || update.colour !== undefined, {
    message: "send at least one of name and colour",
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
  "colour_taken",
  "code_invalid",
  "code_attempts",
  "feed_unreadable",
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
export type Colour = z.infer<typeof colourSchema>;
export type MeUpdate = z.output<typeof meUpdateSchema>;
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

/*
 * What a write stores, shared by the server and the browser's mock server. The caller checks that
 * the event exists and that the version is current, then writes what is returned.
 */

/** What is stored of the event a write is for. A one-off's other fields play no part. */
export type StoredEvent = SeriesRecord | { repeat: null; people: number[] };

type Names = Parameters<typeof normalisePeople>[2];

export interface WriteRefusal {
  ok: false;
  field: PlanField | "people";
  reason: string;
}

function refusal(field: WriteRefusal["field"], reason: string): WriteRefusal {
  return { ok: false, field, reason };
}

const NO_DATE_REASON = "the rule gives no date";

/** What a new event stores. Refuses its people first, then its rule. */
export function planEventCreate(input: EventBody, names: Names): { ok: true; record: EventRecord } | WriteRefusal {
  const people = normalisePeople(input.people, [], names);
  if (!people.ok) return refusal("people", people.reason);
  const record = recordOfNew({ ...input, people: people.people });
  return record ? { ok: true, record } : refusal("repeat", NO_DATE_REASON);
}

/** Why a one-off cannot take a scope or an occurrence date, or undefined when none is named. */
function refuseTarget({ scope, occurrenceDate }: SeriesTarget): WriteRefusal | undefined {
  if (scope !== undefined) return refusal("scope", "is only for a repeating event");
  if (occurrenceDate !== undefined) return refusal("occurrenceDate", "is only for a repeating event");
  return undefined;
}

/**
 * What a change to a stored event stores. It refuses in the order scope, occurrence date (and the
 * series' time zone), people, rule. For a one-off, `series` is the event as it becomes.
 */
export function planEventUpdate(stored: StoredEvent, update: EventUpdate, names: Names): UpdatedSeries | WriteRefusal {
  if (stored.repeat === null) {
    const refused = refuseTarget(update);
    if (refused) return refused;
    const people = normalisePeople(update.people, stored.people, names);
    if (!people.ok) return refusal("people", people.reason);
    const record = recordOfNew({ ...update, people: people.people });
    if (!record) return refusal("repeat", NO_DATE_REASON);
    return { ok: true, series: record, isSeriesEdited: true, added: null };
  }

  const plan = planUpdate(stored, update);
  // A refused rule waits, so that refused people are reported before it.
  if (!plan.ok && plan.field !== "repeat") return plan;
  const people = normalisePeople(update.people, stored.people, names);
  if (!people.ok) return refusal("people", people.reason);
  if (!plan.ok) return plan;

  const withPeople = (record: EventRecord | null): EventRecord | null => record && { ...record, people: people.people };
  return {
    ...plan,
    series: plan.isSeriesEdited ? withPeople(plan.series) : plan.series,
    added: withPeople(plan.added),
  };
}

/** What a delete leaves stored: null when nothing of the event stays. */
export function planEventDelete(
  stored: StoredEvent,
  sent: SeriesTarget,
): { ok: true; series: SeriesRecord | null } | WriteRefusal {
  if (stored.repeat === null) return refuseTarget(sent) ?? { ok: true, series: null };
  return planDelete(stored, sent);
}

/* Occurrences as the API answers them. */

/** Orders events and occurrences by the instant they start, then by id. */
export function compareByStart(a: Pick<CalendarEvent, "id" | "start">, b: Pick<CalendarEvent, "id" | "start">): number {
  return Date.parse(a.start) - Date.parse(b.start) || a.id - b.id;
}

/** The occurrences of a series that overlap `from` to `to`, each as an event of its own date. */
export function occurrenceEventsInRange(
  event: CalendarEvent,
  series: SeriesRecord,
  from: string,
  to: string,
): CalendarEvent[] {
  return occurrencesInRange(series, from, to).map(({ date, start, end }) => ({
    ...event,
    start,
    end,
    occurrenceDate: date,
  }));
}

/** The occurrence of a series on `date`, or undefined when it has none or the date was removed. */
export function occurrenceEventOn(event: CalendarEvent, series: SeriesRecord, date: string): CalendarEvent | undefined {
  const anchorDate = toLocal(series.start, series.timeZone).date;
  if (!isSeriesDate(series.repeat, anchorDate, date) || series.removed.includes(date)) return undefined;
  return { ...event, ...occurrenceTimes(series, date), occurrenceDate: date };
}
