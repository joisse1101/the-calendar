import { describe, expect, it } from "vitest";
import {
  deviceInputSchema,
  eventDeleteSchema,
  eventInputSchema,
  eventUpdateSchema,
  nameInputSchema,
  nameUpdateSchema,
} from "./index.js";

const eventBody = {
  title: "Team lunch",
  start: "2026-05-02T10:00:00.000Z",
  end: "2026-05-02T11:00:00.000Z",
  editor: "alice",
};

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
