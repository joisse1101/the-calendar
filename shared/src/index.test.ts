import { describe, expect, it } from "vitest";
import {
  COLOUR_IDS,
  changeLogEntrySchema,
  colourSchema,
  meUpdateSchema,
  deviceInputSchema,
  eventDeleteSchema,
  eventInputSchema,
  eventRangeSchema,
  eventSchema,
  eventUpdateSchema,
  nameInputSchema,
  nameUpdateSchema,
  normalisePeople,
} from "./index.js";

const eventBody = {
  title: "Team lunch",
  start: "2026-05-02T10:00:00.000Z",
  end: "2026-05-02T11:00:00.000Z",
  timeZone: "UTC",
  editor: "alice",
  people: [],
  repeat: null,
};

/** Every Saturday; 2 May 2026 is one. */
const weekly = { freq: "week", every: 1, days: [5], monthBy: "date", ends: "never" };

describe.each([
  ["create", eventInputSchema, eventBody],
  ["edit", eventUpdateSchema, { ...eventBody, version: 1 }],
])("end and time zone of a %s body", (_kind, schema, body) => {
  const refusedFields = (overrides: Record<string, unknown>) =>
    schema.safeParse({ ...body, ...overrides }).error?.issues.map((issue) => issue.path.join(".")) ?? [];

  it.each(["end", "timeZone"])("requires %s", (field) => {
    expect(refusedFields({ [field]: undefined })).toEqual([field]);
  });

  it("takes a null end", () => {
    expect(refusedFields({ end: null })).toEqual([]);
  });

  it.each(["Mars/Olympus", "", "+01:00", "-05:00", null])("refuses the time zone %j", (timeZone) => {
    expect(refusedFields({ timeZone })).toEqual(["timeZone"]);
  });

  it.each([
    ["at its start", "2026-05-02T10:00:00.000Z"],
    ["before its start", "2026-05-02T09:00:00.000Z"],
    ["on a later day", "2026-05-03T09:00:00.000Z"],
  ])("refuses a timed end %s", (_case, end) => {
    expect(refusedFields({ end })).toEqual(["end"]);
  });

  it("takes a timed end on the same day in the zone though the day differs in UTC", () => {
    // 11:00 and 13:00 on 3 May in Auckland, which is 12 hours ahead of UTC.
    const range = { start: "2026-05-02T23:00:00.000Z", end: "2026-05-03T01:00:00.000Z" };

    expect(refusedFields({ ...range, timeZone: "Pacific/Auckland" })).toEqual([]);
    expect(refusedFields(range)).toEqual(["end"]);
  });

  it("refuses a timed end on a later day in the zone though the day is the same in UTC", () => {
    // 23:00 on 2 May and 01:00 on 3 May in Auckland.
    const range = { start: "2026-05-02T11:00:00.000Z", end: "2026-05-02T13:00:00.000Z" };

    expect(refusedFields({ ...range, timeZone: "Pacific/Auckland" })).toEqual(["end"]);
  });

  it.each(["2026-05-02T10:00:00.000Z", "2026-05-04T23:59:00.000Z"])("takes an all-day end of %s", (end) => {
    expect(refusedFields({ allDay: true, end })).toEqual([]);
  });

  it("refuses an all-day end before the start", () => {
    expect(refusedFields({ allDay: true, end: "2026-05-01T23:59:00.000Z" })).toEqual(["end"]);
  });

  it("reports a start that is no date-time under start", () => {
    expect(refusedFields({ start: "nope" })).toEqual(["start"]);
  });
});

describe("event request schemas", () => {
  it.each([
    ["create", eventInputSchema, eventBody],
    ["edit", eventUpdateSchema, { ...eventBody, version: 1 }],
    ["delete", eventDeleteSchema, { version: 1, editor: "alice" }],
  ])("drops a sent editor from a %s body", (_kind, schema, body) => {
    expect(schema.parse(body)).not.toHaveProperty("editor");
  });

  it.each([
    ["create", eventInputSchema, eventBody],
    ["edit", eventUpdateSchema, { ...eventBody, version: 1 }],
  ])("drops a sent category from a %s body", (_kind, schema, body) => {
    expect(schema.parse({ ...body, category: "social" })).not.toHaveProperty("category");
  });
});

describe("people in a write body", () => {
  it.each([
    ["create", eventInputSchema, eventBody],
    ["edit", eventUpdateSchema, { ...eventBody, version: 1 }],
  ])("is required in a %s body", (_kind, schema, body) => {
    const { people: _people, ...without } = body;

    expect(schema.safeParse(without).success).toBe(false);
  });

  it.each([[[0]], [[-1]], [[1.5]], [["1"]], [Array.from({ length: 101 }, (_, index) => index + 1)]])(
    "refuses %j",
    (people) => {
      expect(eventInputSchema.safeParse({ ...eventBody, people }).success).toBe(false);
    },
  );

  it("takes 100 ids", () => {
    const people = Array.from({ length: 100 }, (_, index) => index + 1);

    expect(eventInputSchema.parse({ ...eventBody, people }).people).toEqual(people);
  });
});

describe("normalisePeople", () => {
  /** Ids 1 to 3 are enabled and id 4 is disabled. */
  const names = [1, 2, 3, 4].map((id) => ({ id, isDisabled: id === 4 }));

  it("drops duplicates and sorts the ids", () => {
    expect(normalisePeople([3, 1, 3], [], names)).toEqual({ ok: true, people: [1, 3] });
  });

  it.each([
    ["all names that were enabled when it was saved", [1, 2]],
    ["a disabled name", [1, 4]],
    ["every enabled name", [1, 2, 3]],
  ])("keeps a list equal to the stored one, here %s", (_case, stored) => {
    expect(normalisePeople([...stored].reverse(), stored, names)).toEqual({ ok: true, people: stored });
  });

  it("refuses an unknown id", () => {
    expect(normalisePeople([1, 9], [], names)).toEqual({ ok: false, reason: "there is no name with id 9" });
  });

  it("refuses a disabled name the event did not have", () => {
    expect(normalisePeople([1, 4], [1], names)).toEqual({ ok: false, reason: "the name with id 4 is disabled" });
  });

  it("accepts a disabled name the event already had", () => {
    expect(normalisePeople([2, 4], [1, 4], names)).toEqual({ ok: true, people: [2, 4] });
  });

  it("stores exactly all enabled names as Everyone", () => {
    expect(normalisePeople([3, 2, 1], [1], names)).toEqual({ ok: true, people: [] });
  });

  it("keeps all enabled names plus a disabled one the event had", () => {
    expect(normalisePeople([1, 2, 3, 4], [4], names)).toEqual({ ok: true, people: [1, 2, 3, 4] });
  });
});

describe("repeat in a write body", () => {
  const refusedFields = (schema: typeof eventInputSchema | typeof eventUpdateSchema, body: object) =>
    schema.safeParse(body).error?.issues.map((issue) => issue.path.join(".")) ?? [];

  it.each([
    ["create", eventInputSchema, eventBody],
    ["edit", eventUpdateSchema, { ...eventBody, version: 1 }],
  ])("is required in a %s body, and may be null or a rule", (_kind, schema, body) => {
    expect(refusedFields(schema, { ...body, repeat: undefined })).toEqual(["repeat"]);
    expect(refusedFields(schema, body)).toEqual([]);
    expect(refusedFields(schema, { ...body, repeat: weekly })).toEqual([]);
  });

  it("refuses a new event whose rule ends before its first occurrence", () => {
    const repeat = { ...weekly, days: [0], ends: "date", until: "2026-05-03" };

    expect(refusedFields(eventInputSchema, { ...eventBody, repeat })).toEqual(["repeat"]);
  });

  it("reads the rule's dates from the start date in the body's zone", () => {
    // 22:00 UTC on Friday 1 May is Saturday 2 May in Auckland.
    const range = { start: "2026-05-01T22:00:00.000Z", end: null, timeZone: "Pacific/Auckland" };
    const repeat = { ...weekly, ends: "date", until: "2026-05-02" };

    expect(refusedFields(eventInputSchema, { ...eventBody, ...range, repeat })).toEqual([]);
  });

  it("leaves the date check of a change for after its version", () => {
    const repeat = { ...weekly, days: [0], ends: "date", until: "2026-05-03" };

    expect(refusedFields(eventUpdateSchema, { ...eventBody, repeat, version: 1 })).toEqual([]);
  });

  it.each([
    ["a start that is no date-time", { start: "nope" }, ["start"]],
    ["a weekly rule without days", { repeat: { ...weekly, days: [] } }, ["repeat.days"]],
    ["an interval of 0", { repeat: { ...weekly, every: 0 } }, ["repeat.every"]],
  ])("reports %s under its own field only", (_case, overrides, fields) => {
    expect(refusedFields(eventInputSchema, { ...eventBody, repeat: weekly, ...overrides })).toEqual(fields);
  });
});

describe.each([
  ["edit", eventUpdateSchema, { ...eventBody, version: 1 }],
  ["delete", eventDeleteSchema, { version: 1 }],
])("part of a series in a %s body", (_kind, schema, body) => {
  it("takes a scope and an occurrence date, and neither", () => {
    const target = { scope: "following", occurrenceDate: "2026-05-02" };

    expect(schema.parse({ ...body, ...target })).toMatchObject(target);
    expect(schema.parse(body)).not.toHaveProperty("scope");
  });

  it.each([
    ["scope", "some"],
    ["occurrenceDate", "2 May"],
  ])("refuses the %s %j", (field, value) => {
    expect(schema.safeParse({ ...body, [field]: value }).error?.issues[0].path).toEqual([field]);
  });
});

describe("answer schemas", () => {
  const event = {
    id: 1,
    title: "Pottery",
    start: "2026-05-02T10:00:00.000Z",
    end: null,
    allDay: false,
    timeZone: "UTC",
    people: [],
    repeat: weekly,
    occurrenceDate: "2026-05-02",
    updatedBy: 1,
    version: 1,
    createdAt: "2026-05-01T08:00:00.000Z",
    updatedAt: "2026-05-01T08:00:00.000Z",
  };
  const entry = {
    id: 1,
    eventId: 1,
    editor: "alice",
    action: "edited",
    eventTitle: "Pottery",
    at: "2026-05-01T08:00:00.000Z",
    scope: "one",
    occurrenceDate: "2026-05-02",
  };

  it.each(["repeat", "occurrenceDate", "updatedBy"])("requires %s on an event, which may be null", (field) => {
    expect(eventSchema.safeParse({ ...event, [field]: undefined }).success).toBe(false);
    expect(eventSchema.safeParse({ ...event, [field]: null }).success).toBe(true);
  });

  it.each(["scope", "occurrenceDate"])("requires %s on a change-log entry, which may be null", (field) => {
    expect(changeLogEntrySchema.safeParse({ ...entry, [field]: undefined }).success).toBe(false);
    expect(changeLogEntrySchema.safeParse({ ...entry, [field]: null }).success).toBe(true);
  });
});

describe("eventRangeSchema", () => {
  const from = "2026-05-01T00:00:00.000Z";

  it("takes a range of 100 days and refuses a longer one", () => {
    expect(eventRangeSchema.safeParse({ from, to: "2026-08-09T00:00:00.000Z" }).success).toBe(true);
    expect(eventRangeSchema.safeParse({ from, to: "2026-08-09T00:00:00.001Z" }).success).toBe(false);
  });
});

describe("admin request schemas", () => {
  it("trims a new name and leaves the admin right off by default", () => {
    expect(nameInputSchema.parse({ name: "  carol  " })).toEqual({ name: "carol", isAdmin: false });
  });

  it.each(["", "   ", "x".repeat(61)])("refuses the name %j", (name) => {
    expect(nameInputSchema.safeParse({ name }).success).toBe(false);
  });

  it.each([{}, { isAdmin: true, isDisabled: true }])(
    "refuses a name change of %j",
    (body) => {
      expect(nameUpdateSchema.safeParse(body).success).toBe(false);
    },
  );

  it("trims a device label and refuses an empty one", () => {
    const body = { code: "abc-234", nameId: 1 };

    expect(deviceInputSchema.parse({ ...body, label: " Phone " }).label).toBe("Phone");
    expect(deviceInputSchema.safeParse({ ...body, label: "  " }).success).toBe(false);
  });

  it("takes a code typed with a hyphen or spaces and refuses one over 16 characters", () => {
    const body = { label: "Phone", nameId: 1 };

    expect(deviceInputSchema.safeParse({ ...body, code: " abc - 234 " }).success).toBe(true);
    expect(deviceInputSchema.safeParse({ ...body, code: "a".repeat(16) }).success).toBe(true);
    expect(deviceInputSchema.safeParse({ ...body, code: "a".repeat(17) }).success).toBe(false);
  });
});

describe("colour and own-profile schemas", () => {
  it("holds the twelve colours in the default order", () => {
    expect(COLOUR_IDS).toEqual([
      "blue", "purple", "coral", "lime", "pink", "teal",
      "amber", "green", "red", "indigo", "brown", "slate",
    ]);
  });

  it("refuses a colour outside the twelve", () => {
    expect(colourSchema.safeParse("mauve").success).toBe(false);
    expect(meUpdateSchema.safeParse({ colour: "mauve" }).success).toBe(false);
  });

  it("trims the name of an own-profile update", () => {
    expect(meUpdateSchema.parse({ name: "  Alice B " })).toEqual({ name: "Alice B" });
  });

  it.each([{ name: "" }, { name: "   " }, { name: "x".repeat(61) }])(
    "refuses the name in %j",
    (body) => {
      expect(meUpdateSchema.safeParse(body).success).toBe(false);
    },
  );

  it("refuses an update with neither a name nor a colour", () => {
    expect(meUpdateSchema.safeParse({}).success).toBe(false);
  });
});
