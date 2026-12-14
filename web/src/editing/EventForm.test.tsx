import { TITLE_MAX_LENGTH, type CalendarEvent } from "@calendar/shared";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { createMockServer, type MockServer } from "../api/mockServer";
import { hasCoarseTarget, readComponentCss } from "../components/cssRules";
import { EventForm } from "./EventForm";
import { TEST_SESSION, TestSession } from "../test/session";

// jsdom does not implement the modal methods of <dialog>, so stub them.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    this.removeAttribute("open");
  };
});

function at(day: number, hour: number): string {
  return new Date(2030, 2, day, hour).toISOString();
}

let server: MockServer;
let seeded: CalendarEvent;
const onSaved = vi.fn();
const onClose = vi.fn();

beforeEach(() => {
  server = createMockServer();
  seeded = server.seed({ title: "Standup", category: "meeting", start: at(4, 9), end: at(4, 10) });
  vi.stubGlobal("fetch", server.fetch);
  onSaved.mockReset();
  onClose.mockReset();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderNew() {
  render(<EventForm mode="new" initialDate={new Date(2030, 2, 6)} onSaved={onSaved} onClose={onClose} />, { wrapper: TestSession });
}

function renderEdit(event: CalendarEvent = seeded) {
  render(<EventForm mode="edit" event={event} onSaved={onSaved} onClose={onClose} />, { wrapper: TestSession });
}

const titleInput = () => screen.getByRole("textbox", { name: "Title" });
const dateInput = () => screen.getByLabelText("Date");
const timeInput = () => screen.getByLabelText("Time");
const allDaySwitch = () => screen.getByRole("switch", { name: "All day" });
const category = (name: string) => screen.getByRole("radio", { name });
const saveButton = () => screen.getByRole("button", { name: /^Sav/ });

function change(input: HTMLElement, value: string) {
  fireEvent.change(input, { target: { value } });
}

async function savedEvent() {
  await userEvent.click(saveButton());
  await vi.waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  return onSaved.mock.calls[0][0] as CalendarEvent;
}

describe("EventForm layout and fields", () => {
  test("new mode is a labelled dialog with the selected day, 12:00 and Other", () => {
    renderNew();
    expect(screen.getByRole("dialog", { name: "New event" })).toBeInTheDocument();
    expect(titleInput()).toHaveValue("");
    expect(titleInput()).toHaveAttribute("placeholder", "Family dinner");
    expect(titleInput()).toHaveFocus();
    expect(dateInput()).toHaveValue("2030-03-06");
    expect(timeInput()).toHaveValue("12:00");
    const choices = within(screen.getByRole("radiogroup", { name: "Category" })).getAllByRole("radio");
    expect(choices.map((c) => c.textContent)).toEqual(["Work", "Social", "Home", "Travel", "Other"]);
    expect(category("Other")).toBeChecked();
    expect(allDaySwitch()).not.toBeChecked();
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete event" })).toBeNull();
  });

  test("says whose name the change is saved under", () => {
    render(
      <TestSession session={{ ...TEST_SESSION, name: "bob" }}>
        <EventForm mode="new" initialDate={new Date(2030, 2, 6)} onSaved={onSaved} onClose={onClose} />
      </TestSession>,
    );
    const row = screen.getByText("Saving as", { exact: false });
    expect(row).toHaveTextContent("Saving as bob");
    expect(screen.getByRole("img", { name: "bob" })).toHaveClass("editor-badge--sm");
    expect(screen.queryByText(/Last edited by/)).toBeNull();
  });

  test("edit mode fills the fields from the event and offers Delete event before Cancel and Save event", () => {
    render(<EventForm mode="edit" event={seeded} onSaved={onSaved} onClose={onClose} onDelete={vi.fn()} />, { wrapper: TestSession });
    expect(screen.getByRole("dialog", { name: "Edit event" })).toBeInTheDocument();
    expect(titleInput()).toHaveValue("Standup");
    expect(dateInput()).toHaveValue("2030-03-04");
    expect(timeInput()).toHaveValue("09:00");
    const actions = screen.getByRole("button", { name: "Cancel" }).parentElement!;
    expect(within(actions).getAllByRole("button").map((b) => b.textContent)).toEqual(["Delete event", "Cancel", "Save event"]);
    expect(saveButton()).toHaveClass("button--primary");
  });

  test("All day turns Time off", async () => {
    renderNew();
    await userEvent.click(allDaySwitch());
    expect(allDaySwitch()).toBeChecked();
    expect(timeInput()).toBeDisabled();
  });

  test("keeps an older category of the edited event as a choice, and an unchanged save keeps it", async () => {
    renderEdit();
    expect(category("meeting")).toBeChecked();
    await userEvent.click(category("Work"));
    await userEvent.click(category("meeting"));
    const saved = await savedEvent();
    expect(saved).toMatchObject({ category: "meeting", start: seeded.start, end: seeded.end });
  });

  test("a moved two-hour event is saved two hours long", async () => {
    renderEdit(server.seed({ title: "Workshop", category: "work", start: at(4, 9), end: at(4, 11) }));
    change(dateInput(), "2030-03-07");
    change(timeInput(), "15:00");
    expect(await savedEvent()).toMatchObject({ start: at(7, 15), end: at(7, 17) });
  });

  test("an all-day save runs from 00:00 to 23:59", async () => {
    renderNew();
    await userEvent.type(titleInput(), "Holiday");
    await userEvent.click(allDaySwitch());
    expect(await savedEvent()).toMatchObject({
      allDay: true,
      start: new Date(2030, 2, 6).toISOString(),
      end: new Date(2030, 2, 6, 23, 59).toISOString(),
    });
  });

  test("Cancel and Escape close the form without a request", async () => {
    renderNew();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(2);
    expect(server.requestCount()).toBe(0);
  });

  test("has a 44 px target rule under the coarse pointer", () => {
    expect(hasCoarseTarget(readComponentCss("../editing/EventForm"), ".event-form__input")).toBe(true);
  });
});

describe("EventForm validation", () => {
  test("an empty title sends no request, shows a message and typing clears it", async () => {
    renderNew();
    await userEvent.click(saveButton());
    expect(server.requestCount()).toBe(0);
    expect(titleInput()).toHaveAccessibleDescription("Give the event a title.");
    expect(titleInput()).toBeInvalid();
    expect(onSaved).not.toHaveBeenCalled();

    await userEvent.type(titleInput(), "P");
    expect(titleInput()).not.toHaveAccessibleDescription();
  });

  test("an empty date or time sends no request", async () => {
    renderNew();
    await userEvent.type(titleInput(), "Planning");
    change(dateInput(), "");
    change(timeInput(), "");
    await userEvent.click(saveButton());
    expect(server.requestCount()).toBe(0);
    expect(dateInput()).toHaveAccessibleDescription("Pick a date.");
    expect(timeInput()).toHaveAccessibleDescription("Pick a time.");
  });

  test("a title over the limit sends no request", async () => {
    renderNew();
    change(titleInput(), "x".repeat(TITLE_MAX_LENGTH + 1));
    await userEvent.click(saveButton());
    expect(server.requestCount()).toBe(0);
    expect(titleInput()).toHaveAccessibleDescription(`Title must be at most ${TITLE_MAX_LENGTH} characters`);
  });

  test("fixing the input and saving again sends the request", async () => {
    renderNew();
    await userEvent.click(saveButton());
    await userEvent.type(titleInput(), "Planning");
    expect(await savedEvent()).toMatchObject({ title: "Planning" });
  });
});

describe("EventForm save failures", () => {
  async function editTitleAndSave() {
    await userEvent.clear(titleInput());
    await userEvent.type(titleInput(), "Moved standup");
    await userEvent.click(saveButton());
  }

  test("a stale save (409 from a real version clash) keeps the input and offers Reload their version", async () => {
    renderEdit();
    // Another editor saves first, so the form's version 1 is stale.
    await server.fetchAs("bob")(`/api/events/${seeded.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Changed by bob",
        category: "task",
        start: seeded.start,
        end: seeded.end,
        allDay: false,
        version: 1,
      }),
    });
    await editTitleAndSave();
    expect(await screen.findByRole("alert")).toHaveTextContent("bob changed this event just now. Reload to see their version.");
    expect(saveButton()).not.toHaveClass("button--primary");
    expect(screen.getByRole("button", { name: "Reload their version" })).toHaveClass("button--primary");
    expect(screen.queryByRole("button", { name: "Save mine" })).toBeNull();
    expect(titleInput()).toHaveValue("Moved standup");
    expect(onSaved).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Reload their version" }));
    expect(titleInput()).toHaveValue("Changed by bob");
    expect(screen.queryByRole("alert")).toBeNull();

    await userEvent.click(saveButton());
    await vi.waitFor(() => expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ title: "Changed by bob", version: 3 })));
  });

  test("a 409 the change log cannot explain says someone changed the event", async () => {
    renderEdit();
    server.failNext(409);
    await editTitleAndSave();
    expect(await screen.findByRole("alert")).toHaveTextContent("Someone changed this event. Reload to see their version.");
    expect(titleInput()).toHaveValue("Moved standup");
    expect(saveButton()).toBeEnabled();
  });

  test("429 asks the user to try again shortly and keeps the input", async () => {
    renderEdit();
    server.rateLimitNext();
    await editTitleAndSave();
    expect(await screen.findByRole("alert")).toHaveTextContent("Try again shortly");
    expect(titleInput()).toHaveValue("Moved standup");
    expect(onSaved).not.toHaveBeenCalled();
    expect(saveButton()).toBeEnabled();
  });

  test.each([500, "network" as const])("failure %s says the event could not be saved and keeps the input", async (status) => {
    renderEdit();
    server.failNext(status);
    await editTitleAndSave();
    expect(await screen.findByRole("alert")).toHaveTextContent('Couldn\'t save "Moved standup". Check your connection and try again.');
    expect(titleInput()).toHaveValue("Moved standup");
    expect(saveButton()).toBeEnabled();
  });

  test("a retry after a failure saves the event", async () => {
    renderEdit();
    server.failNext(500);
    await editTitleAndSave();
    await screen.findByRole("alert");
    await userEvent.click(saveButton());
    await vi.waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(server.events()[0].title).toBe("Moved standup");
  });

  test("Save is disabled while the request is in flight and sends one request", async () => {
    renderEdit();
    const release = server.stallNext();
    await editTitleAndSave();
    const button = saveButton();
    expect(button).toBeDisabled();
    await userEvent.click(button);
    expect(server.requestCount()).toBe(1);
    release();
    await vi.waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(server.writes()).toHaveLength(1);
  });
});
