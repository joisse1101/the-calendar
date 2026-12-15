import type { CalendarEvent } from "@calendar/shared";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { createMockServer } from "../api/mockServer";
import { TestSession } from "../test/session";
import { DeleteDialog } from "./DeleteDialog";

// jsdom does not implement the modal methods of <dialog>, so stub them.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});

afterEach(() => {
  vi.unstubAllGlobals();
});

test("deletes only the opened date of a series", async () => {
  const server = createMockServer();
  vi.stubGlobal("fetch", server.fetch);
  const repeat = { freq: "week" as const, every: 1, days: [0], monthBy: "date" as const, ends: "never" as const };
  const range = { title: "Choir", start: "2030-03-04T09:00:00.000Z", end: "2030-03-04T10:00:00.000Z" };
  server.seed({ ...range, timeZone: "UTC", repeat });
  const response = await server.fetch("/api/events/1?occurrenceDate=2030-03-11");
  const occurrence = (await response.json()) as CalendarEvent;
  const onDeleted = vi.fn();
  render(<DeleteDialog event={occurrence} onCancel={vi.fn()} onDeleted={onDeleted} onStale={vi.fn()} />, {
    wrapper: TestSession,
  });

  await userEvent.click(screen.getByRole("button", { name: "Delete event" }));

  await vi.waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1));
  expect(server.changeLog()[0]).toMatchObject({ action: "removed", scope: "one", occurrenceDate: "2030-03-11" });
  expect(server.events()).toMatchObject([{ id: 1, version: 2 }]);
});

test.each([
  ["one" as const, 'This removes "Choir" for everyone. Only the one on 11 Mar. The change is recorded under alice.'],
  ["following" as const, 'This removes "Choir" for everyone. The one on 11 Mar and every one after it. The change is recorded under alice.'],
  ["all" as const, 'This removes "Choir" for everyone. Every event in the series. The change is recorded under alice.'],
])("says what goes for the scope %s and sends it with the date", async (scope, message) => {
  const server = createMockServer();
  vi.stubGlobal("fetch", server.fetch);
  const repeat = { freq: "week" as const, every: 1, days: [0], monthBy: "date" as const, ends: "never" as const };
  server.seed({ title: "Choir", start: "2030-03-04T09:00:00.000Z", end: "2030-03-04T10:00:00.000Z", timeZone: "UTC", repeat });
  const occurrence = (await (await server.fetch("/api/events/1?occurrenceDate=2030-03-11")).json()) as CalendarEvent;
  render(<DeleteDialog event={occurrence} scope={scope} onCancel={vi.fn()} onDeleted={vi.fn()} onStale={vi.fn()} />, {
    wrapper: TestSession,
  });

  expect(screen.getByRole("dialog")).toHaveAccessibleDescription(message);
  await userEvent.click(screen.getByRole("button", { name: "Delete event" }));

  await vi.waitFor(() => expect(server.changeLog()[0]).toMatchObject({ action: "removed", scope, occurrenceDate: "2030-03-11" }));
});

test("names no part of the event for a one-off", async () => {
  const server = createMockServer();
  vi.stubGlobal("fetch", server.fetch);
  const event = server.seed({ title: "Standup", start: "2030-03-04T09:00:00.000Z", end: null });
  render(<DeleteDialog event={event} scope="all" onCancel={vi.fn()} onDeleted={vi.fn()} onStale={vi.fn()} />, {
    wrapper: TestSession,
  });

  expect(screen.getByRole("dialog")).toHaveAccessibleDescription(
    'This removes "Standup" for everyone. The change is recorded under alice.',
  );
});
