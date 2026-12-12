import { eventInputSchema, TITLE_MAX_LENGTH } from "@calendar/shared";
import type { EventFields } from "../api/client";
import { localInputToIso } from "./localDateTime";

export interface FormValues {
  title: string;
  category: string;
  /** datetime-local value, local time. */
  start: string;
  end: string;
  allDay: boolean;
}

export type FormField = "title" | "category" | "start" | "end";
export type FormErrors = Partial<Record<FormField, string>>;

export type Validation = { ok: true; fields: EventFields } | { ok: false; errors: FormErrors };

const FIELD_NAMES: readonly FormField[] = ["title", "category", "start", "end"];

const SCHEMA_MESSAGES: Record<FormField, string> = {
  title: `Title must be at most ${TITLE_MAX_LENGTH} characters`,
  category: "Choose a category",
  start: "Enter a valid start",
  end: "End must not be before the start",
};

function isFormField(key: unknown): key is FormField {
  return FIELD_NAMES.some((name) => name === key);
}

function requiredErrors(values: FormValues): FormErrors {
  const errors: FormErrors = {};
  if (!values.title.trim()) errors.title = "Title is required";
  if (!values.category) errors.category = "Choose a category";
  if (!localInputToIso(values.start)) errors.start = "Start is required";
  if (!localInputToIso(values.end)) errors.end = "End is required";
  return errors;
}

/** Checks the form values: required fields first, then the shared event schema (length, end not before start). */
export function validateForm(values: FormValues): Validation {
  const required = requiredErrors(values);
  if (Object.keys(required).length > 0) return { ok: false, errors: required };

  const parsed = eventInputSchema.safeParse({
    title: values.title.trim(),
    category: values.category,
    start: localInputToIso(values.start),
    end: localInputToIso(values.end),
    allDay: values.allDay,
  });
  if (parsed.success) {
    const { title, category, start, end, allDay } = parsed.data;
    return { ok: true, fields: { title, category, start, end, allDay } };
  }

  const errors: FormErrors = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (isFormField(field) && !errors[field]) errors[field] = SCHEMA_MESSAGES[field];
  }
  return { ok: false, errors };
}
