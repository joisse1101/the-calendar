import { describe, expect, it } from "vitest";
import {
  deviceInputSchema,
  eventDeleteSchema,
  eventInputSchema,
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
};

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
