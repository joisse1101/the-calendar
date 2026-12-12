import { TITLE_MAX_LENGTH, type CalendarEvent } from "@calendar/shared";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { createMockServer, type MockServer } from "../api/mockServer";
import { hasCoarseTarget, readComponentCss } from "../components/cssRules";
import { EventForm } from "./EventForm";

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
  render(<EventForm mode="new" initialDate={new Date(2030, 2, 6)} onSaved={onSaved} onClose={onClose} />);
}

function renderEdit(event: CalendarEvent = seeded) {
  render(<EventForm mode="edit" event={event} onSaved={onSaved} onClose={onClose} />);
}

const titleInput = () => screen.getByRole("textbox", { name: "Title" });
const endInput = () => screen.getByLabelText("End");
const saveButton = () => screen.getByRole("button", { name: /^Sav/ });

function setEnd(value: string) {
  fireEvent.change(endInput(), { target: { value } });
}

describe("EventForm layout and fields", () => {
  test("new mode is a labelled dialog with the day's default times", () => {
    renderNew();
    expect(screen.getByRole("dialog", { name: "New event" })).toBeInTheDocument();
    expect(titleInput()).toHaveValue("");
    expect(screen.getByLabelText("Start")).toHaveValue("2030-03-06T09:00");
    expect(endInput()).toHaveValue("2030-03-06T10:00");
    expect(screen.getByRole("combobox", { name: "Category" })).toHaveValue("other");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["Work", "Social", "Home", "Travel", "Other"]);
    expect(screen.getByRole("checkbox", { name: "All day" })).not.toBeChecked();
  });

  test("edit mode fills the fields from the event", () => {
    renderEdit();
    expect(screen.getByRole("dialog", { name: "Edit event" })).toBeInTheDocument();
    expect(titleInput()).toHaveValue("Standup");
    expect(screen.getByLabelText("Start")).toHaveValue("2030-03-04T09:00");
    expect(endInput()).toHaveValue("2030-03-04T10:00");
  });

  test("keeps an unknown category of the edited event as an option", () => {
    renderEdit({ ...seeded, category: "birthday" });
    const select = screen.getByRole("combobox", { name: "Category" });
    expect(select).toHaveValue("birthday");
    expect(screen.getByRole("option", { name: "birthday" })).toBeInTheDocument();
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
  test("an empty title sends no request and shows a message beside the title", async () => {
    renderNew();
    await userEvent.click(saveButton());
    expect(server.requestCount()).toBe(0);
    expect(titleInput()).toHaveAccessibleDescription("Title is required");
    expect(titleInput()).toBeInvalid();
    expect(onSaved).not.toHaveBeenCalled();
  });

  test("an end before the start sends no request and shows a message beside the end", async () => {
    renderNew();
    await userEvent.type(titleInput(), "Planning");
    setEnd("2030-03-06T08:00");
    await userEvent.click(saveButton());
    expect(server.requestCount()).toBe(0);
    expect(endInput()).toHaveAccessibleDescription("End must not be before the start");
    expect(titleInput()).not.toHaveAccessibleDescription();
  });

  test("an empty start or end sends no request", async () => {
    renderNew();
    await userEvent.type(titleInput(), "Planning");
    setEnd("");
    fireEvent.change(screen.getByLabelText("Start"), { target: { value: "" } });
    await userEvent.click(saveButton());
    expect(server.requestCount()).toBe(0);
    expect(screen.getByLabelText("Start")).toHaveAccessibleDescription("Start is required");
    expect(endInput()).toHaveAccessibleDescription("End is required");
  });

  test("a title over the limit sends no request", async () => {
    renderNew();
    fireEvent.change(titleInput(), { target: { value: "x".repeat(TITLE_MAX_LENGTH + 1) } });
    await userEvent.click(saveButton());
    expect(server.requestCount()).toBe(0);
    expect(titleInput()).toHaveAccessibleDescription(`Title must be at most ${TITLE_MAX_LENGTH} characters`);
  });

  test("fixing the input and saving again sends the request and clears the message", async () => {
    renderNew();
    await userEvent.click(saveButton());
    await userEvent.type(titleInput(), "Planning");
    await userEvent.click(saveButton());
    await vi.waitFor(() => expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ title: "Planning" })));
    expect(titleInput()).not.toHaveAccessibleDescription();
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
    await server.fetch(`/api/events/${seeded.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Changed by bob",
        category: "task",
        start: seeded.start,
        end: seeded.end,
        allDay: false,
        version: 1,
        editor: "bob",
      }),
    });
    await editTitleAndSave();
    expect(await screen.findByRole("alert")).toHaveTextContent("This event changed while you were editing it");
    expect(titleInput()).toHaveValue("Moved standup");
    expect(onSaved).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "Reload their version" }));
    expect(titleInput()).toHaveValue("Changed by bob");
    expect(screen.queryByRole("alert")).toBeNull();

    await userEvent.click(saveButton());
    await vi.waitFor(() => expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ title: "Changed by bob", version: 3 })));
  });

  test("a forced 409 shows the stale message and keeps the input", async () => {
    renderEdit();
    server.failNext(409);
    await editTitleAndSave();
    expect(await screen.findByRole("alert")).toHaveTextContent("changed while you were editing");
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

  test.each([500, "network" as const])("failure %s shows a generic message and keeps the input", async (status) => {
    renderEdit();
    server.failNext(status);
    await editTitleAndSave();
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not save the event");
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
