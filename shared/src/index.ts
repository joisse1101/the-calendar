import { z } from "zod";

export const TITLE_MAX_LENGTH = 200;
export const EDITOR_MAX_LENGTH = 60;
export const DEFAULT_EDITOR = "Someone";

/** Editor name: trimmed, 1 to 60 characters, "Someone" only when the field is missing. */
export const editorSchema = z
  .string()
  .trim()
  .min(1)
  .max(EDITOR_MAX_LENGTH)
  .optional()
  .transform((name) => name ?? DEFAULT_EDITOR);

const dateTimeSchema = z.iso.datetime();

const eventFieldsShape = {
  title: z.string().min(1).max(TITLE_MAX_LENGTH),
  category: z.string().min(1),
  start: dateTimeSchema,
  end: dateTimeSchema,
  allDay: z.boolean().default(false),
};

const endNotBeforeStart = {
  message: "end must be the same as or later than start",
  path: ["end"],
};

function isRangeValid(event: { start: string; end: string }): boolean {
  return Date.parse(event.end) >= Date.parse(event.start);
}

/** Body of POST /api/events. */
export const eventInputSchema = z
  .object({ ...eventFieldsShape, editor: editorSchema })
  .refine(isRangeValid, endNotBeforeStart);

/** Body of PUT /api/events/:id. */
export const eventUpdateSchema = z
  .object({
    ...eventFieldsShape,
    editor: editorSchema,
    version: z.number().int().min(1),
  })
  .refine(isRangeValid, endNotBeforeStart);

/** Body of DELETE /api/events/:id. */
export const eventDeleteSchema = z.object({
  version: z.number().int().min(1),
  editor: editorSchema,
});

export const eventSchema = z.object({
  id: z.number().int(),
  title: z.string(),
  category: z.string(),
  start: z.string(),
  end: z.string(),
  allDay: z.boolean(),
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

export const errorCodeSchema = z.enum([
  "bad_request",
  "not_found",
  "version_conflict",
  "rate_limited",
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
export type ErrorCode = z.infer<typeof errorCodeSchema>;
export type ErrorBody = z.infer<typeof errorBodySchema>;
