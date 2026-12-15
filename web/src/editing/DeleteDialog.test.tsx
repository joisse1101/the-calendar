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
