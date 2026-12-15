import { TITLE_MAX_LENGTH, type CalendarEvent } from "@calendar/shared";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { createMockServer, type MockServer } from "../api/mockServer";
import { hasCoarseTarget, readComponentCss } from "../components/cssRules";
import { EventForm } from "./EventForm";
import { TEST_SESSION, TestSession } from "../test/session";
import { setViewportWidth } from "../test/mockViewport";
import { TEST_TIME_ZONE } from "../test/timeZone";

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
  seeded = server.seed({ title: "Standup", start: at(4, 9), end: at(4, 10) });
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
const timeInput = () => screen.getByLabelText("Starts");
const endTimeInput = () => screen.getByLabelText("Ends (optional)");
const startDateInput = () => screen.getByLabelText("Start date");
const endDateInput = () => screen.getByLabelText("End date (optional)");
const allDaySwitch = () => screen.getByRole("switch", { name: "All day" });
const saveButton = () => screen.getByRole("button", { name: /^Sav/ });

function change(input: HTMLElement, value: string) {
  fireEvent.change(input, { target: { value } });
}

async function savedEvent() {
  await userEvent.click(saveButton());
  await vi.waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  return onSaved.mock.calls[0][0] as CalendarEvent;
}

describe("EventForm initial focus", () => {
  test("a new event focuses the title", () => {
    renderNew();
    expect(titleInput()).toHaveFocus();
  });

  test("an existing event focuses the dialog, not an input, so no keyboard opens", async () => {
    renderEdit();
    const dialog = screen.getByRole("dialog", { name: "Edit event" });
    expect(dialog).toHaveFocus();
    expect(titleInput()).not.toHaveFocus();
    await userEvent.tab();
    expect(dialog).toContainElement(document.activeElement as HTMLElement);
  });

  test("an existing event on a phone focuses the sheet, and Escape closes it", async () => {
    setViewportWidth(390);
    try {
      renderEdit();
      const sheet = screen.getByRole("dialog", { name: "Edit event" });
      expect(sheet).toHaveFocus();
      expect(titleInput()).not.toHaveFocus();
      await userEvent.keyboard("{Escape}");
      expect(onClose).toHaveBeenCalled();
    } finally {
      setViewportWidth(1280);
    }
  });

  test("a new event on a phone focuses the title", () => {
    setViewportWidth(390);
    try {
      renderNew();
      expect(titleInput()).toHaveFocus();
    } finally {
      setViewportWidth(1280);
    }
  });
});

describe("EventForm layout and fields", () => {
  test("new mode is a labelled dialog with the selected day and 12:00", () => {
    renderNew();
    expect(screen.getByRole("dialog", { name: "New event" })).toBeInTheDocument();
    expect(titleInput()).toHaveValue("");
    expect(titleInput()).toHaveAttribute("placeholder", "Family dinner");
    expect(titleInput()).toHaveFocus();
    expect(dateInput()).toHaveValue("2030-03-06");
    expect(timeInput()).toHaveValue("12:00");
    expect(endTimeInput()).toHaveValue("");
    expect(screen.queryByRole("radiogroup")).toBeNull();
    expect(allDaySwitch()).not.toBeChecked();
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete event" })).toBeNull();
  });

  test("lists Title, All day, Date, Starts, Ends and Who is it for in that order", () => {
    renderNew();
    const fields = [titleInput(), allDaySwitch(), dateInput(), timeInput(), endTimeInput(), screen.getByRole("group", { name: "Who is it for" })];
    for (let index = 1; index < fields.length; index += 1) {
      expect(fields[index - 1].compareDocumentPosition(fields[index])).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    }
  });

  test("a new event starts for Everyone", () => {
    renderNew();
    expect(screen.getByRole("button", { name: "Everyone" })).toHaveAttribute("aria-pressed", "true");
  });

  test("saves the people chosen in the picker", async () => {
    renderNew();
    await userEvent.type(titleInput(), "Swimming");
    await userEvent.click(screen.getByRole("button", { name: "bob" }));
    expect(await savedEvent()).toMatchObject({ people: [1, 3] });
  });

  test("names the last editor by first name on the edit form", () => {
    render(<EventForm mode="edit" event={seeded} lastEditor="Bob Smith" onSaved={onSaved} onClose={onClose} />, { wrapper: TestSession });
    expect(screen.getByText("Last changed by Bob")).toBeInTheDocument();
  });

  test("names no last editor when the change log cannot tell", () => {
    renderEdit();
    expect(screen.queryByText(/Last changed by/)).toBeNull();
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

  test("All day shows Start date and End date and no time field", async () => {
    renderNew();
    await userEvent.click(allDaySwitch());
    expect(allDaySwitch()).toBeChecked();
    expect(startDateInput()).toHaveValue("2030-03-06");
    expect(endDateInput()).toHaveValue("");
    expect(endDateInput()).toHaveAttribute("min", "2030-03-06");
    expect(screen.queryByLabelText("Date")).toBeNull();
    expect(screen.queryByLabelText("Starts")).toBeNull();
    expect(screen.queryByLabelText("Ends (optional)")).toBeNull();
  });

  test("an unchanged save keeps the start and end", async () => {
    renderEdit();
    const saved = await savedEvent();
    expect(saved).toMatchObject({ start: seeded.start, end: seeded.end });
  });

  test("a new event is saved for Everyone", async () => {
    renderNew();
    await userEvent.type(titleInput(), "Planning");
    expect(await savedEvent()).toMatchObject({ people: [] });
  });

  test("an edit sends the event's people unchanged", async () => {
    renderEdit(server.seed({ title: "Swimming", start: at(4, 9), end: at(4, 10), people: [1, 3] }));
    await userEvent.type(titleInput(), " lesson");
    expect(await savedEvent()).toMatchObject({ title: "Swimming lesson", people: [1, 3] });
  });

  test("changing only the start leaves the end where it was", async () => {
    renderEdit(server.seed({ title: "Workshop", start: at(4, 10), end: at(4, 12) }));
    change(timeInput(), "11:00");
    expect(await savedEvent()).toMatchObject({ start: at(4, 11), end: at(4, 12) });
  });

  test("a rename sends the stored start, end and time zone of a two-hour event", async () => {
    const start = at(4, 9);
    const end = new Date(Date.parse(start) + 2 * 3_600_000).toISOString();
    // A zone other than the one the tests run in, where the event still starts and ends on one day
    // (a fixed zone put it across midnight when the tests ran in UTC).
    const day = (instant: string, zone: string) => new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(new Date(instant));
    const timeZone = ["Pacific/Auckland", "America/Lima", "Europe/Paris", "Asia/Kolkata", "America/Denver"].find(
      (zone) => zone !== TEST_TIME_ZONE && day(start, zone) === day(end, zone),
    )!;
    renderEdit(server.seed({ title: "Workshop", start, end, timeZone }));
    await userEvent.type(titleInput(), " two");
    expect(await savedEvent()).toMatchObject({ title: "Workshop two", start, end, timeZone });
  });

  test("an old event over several days opens with an empty Ends and is saved without an end", async () => {
    renderEdit(server.seed({ title: "Night shift", start: at(4, 9), end: at(5, 10) }));
    expect(endTimeInput()).toHaveValue("");
    await userEvent.type(titleInput(), " late");
    expect(await savedEvent()).toMatchObject({ title: "Night shift late", start: at(4, 9), end: null });
  });

  test("an all-day save of a new event starts at 00:00 and has no end", async () => {
    renderNew();
    await userEvent.type(titleInput(), "Holiday");
    await userEvent.click(allDaySwitch());
    expect(await savedEvent()).toMatchObject({
      allDay: true,
      start: new Date(2030, 2, 6).toISOString(),
      end: null,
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

describe("EventForm when the list of names changed", () => {
  const namesWithBobDisabled = TEST_SESSION.names.map((entry) => ({ ...entry, isDisabled: entry.name === "bob" }));
  const refresh = vi.fn();

  function formWith(names: typeof TEST_SESSION.names, props: { event?: CalendarEvent } = {}) {
    const shared = { onSaved, onClose };
    return (
      <TestSession session={{ ...TEST_SESSION, names, refresh }}>
        {props.event ? (
          <EventForm mode="edit" event={props.event} {...shared} />
        ) : (
          <EventForm mode="new" initialDate={new Date(2030, 2, 6)} {...shared} />
        )}
      </TestSession>
    );
  }

  beforeEach(() => {
    refresh.mockReset();
  });

  test("asks for the session again and says so when a save is refused for its people", async () => {
    render(formWith(TEST_SESSION.names));
    await userEvent.type(titleInput(), "Swimming");
    await userEvent.click(screen.getByRole("button", { name: "Just me" }));
    await userEvent.click(screen.getByRole("button", { name: "bob" }));
    server.setDisabled("bob", true);
    await userEvent.click(saveButton());
    expect(await screen.findByRole("alert")).toHaveTextContent("The list of names changed. Check who this is for and save again.");
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(titleInput()).toHaveValue("Swimming");
    expect(onSaved).not.toHaveBeenCalled();
  });

  test("stops selecting and sending a name disabled meanwhile once the session answers", async () => {
    const { rerender } = render(formWith(TEST_SESSION.names));
    await userEvent.type(titleInput(), "Swimming");
    await userEvent.click(screen.getByRole("button", { name: "carol" }));
    rerender(formWith(namesWithBobDisabled));
    expect(screen.queryByRole("button", { name: "bob" })).toBeNull();
    expect(await savedEvent()).toMatchObject({ people: [1] });
  });

  test("keeps a disabled name the event already had", async () => {
    const event = server.seed({ title: "Swimming", start: at(4, 9), end: at(4, 10), people: [2] });
    server.setDisabled("bob", true);
    render(formWith(namesWithBobDisabled, { event }));
    expect(screen.getByRole("button", { name: "bob" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.type(titleInput(), " lesson");
    expect(await savedEvent()).toMatchObject({ people: [2] });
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
    expect(timeInput()).toHaveAccessibleDescription("Pick a start time.");
  });

  test("an end time before the start sends no request, is linked to Ends and typing clears it", async () => {
    renderNew();
    await userEvent.type(titleInput(), "Planning");
    change(endTimeInput(), "11:00");
    await userEvent.click(saveButton());
    expect(server.requestCount()).toBe(0);
    expect(endTimeInput()).toHaveAccessibleDescription("The end time must be after the start time.");
    expect(endTimeInput()).toBeInvalid();
    expect(timeInput()).not.toHaveAccessibleDescription();

    change(endTimeInput(), "13:00");
    expect(endTimeInput()).not.toHaveAccessibleDescription();
  });

  test("an end time equal to the start sends no request", async () => {
    renderNew();
    await userEvent.type(titleInput(), "Planning");
    change(endTimeInput(), "12:00");
    await userEvent.click(saveButton());
    expect(server.requestCount()).toBe(0);
    expect(screen.getByText("The end time must be after the start time.")).toBeInTheDocument();
  });

  test("an end date before the start date sends no request and is linked to End date", async () => {
    renderNew();
    await userEvent.type(titleInput(), "Holiday");
    await userEvent.click(allDaySwitch());
    change(endDateInput(), "2030-03-05");
    await userEvent.click(saveButton());
    expect(server.requestCount()).toBe(0);
    expect(endDateInput()).toHaveAccessibleDescription("The end date is before the start date.");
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

describe("EventForm clearing an end", () => {
  const clearButton = (name: string) => screen.getByRole("button", { name });

  test("Clear end time empties Ends, focuses it and hides the button in place", async () => {
    renderEdit();
    const clear = clearButton("Clear end time");
    expect(clear).not.toHaveClass("event-form__clear--empty");

    await userEvent.click(clear);

    expect(endTimeInput()).toHaveValue("");
    expect(endTimeInput()).toHaveFocus();
    expect(clear).toBeInTheDocument();
    expect(clear).toHaveClass("event-form__clear--empty");
    expect(readComponentCss("../editing/EventForm")).toMatch(/\.event-form__clear--empty\s*\{\s*visibility: hidden;/);
  });

  test("entering an end time shows the button that was already in place", () => {
    renderNew();
    const clear = clearButton("Clear end time");
    expect(clear).toHaveClass("event-form__clear--empty");

    change(endTimeInput(), "13:00");

    expect(clearButton("Clear end time")).toBe(clear);
    expect(clear).not.toHaveClass("event-form__clear--empty");
  });

  test("a cleared end date is saved as no end", async () => {
    const start = new Date(2030, 2, 4).toISOString();
    const end = new Date(2030, 2, 6, 23, 59).toISOString();
    renderEdit(server.seed({ title: "Trip", start, end, allDay: true }));
    expect(endDateInput()).toHaveValue("2030-03-06");

    await userEvent.click(clearButton("Clear end date"));

    expect(endDateInput()).toHaveValue("");
    expect(endDateInput()).toHaveFocus();
    expect(await savedEvent()).toMatchObject({ start, end: null });
  });
});

describe("EventForm earlier text", () => {
  async function reloadAfterClash() {
    server.failNext(409);
    await userEvent.click(saveButton());
    await userEvent.click(await screen.findByRole("button", { name: "Reload their version" }));
    return screen.getByRole("group", { name: "Your earlier text" });
  }

  test("gives the date and the start and end time in the page's words", async () => {
    renderEdit();
    const earlier = await reloadAfterClash();
    expect(earlier).toHaveTextContent("Date: Monday 4 March");
    expect(earlier).toHaveTextContent("Time: 09:00 to 10:00");
  });

  test("gives both dates of an all-day event with an end date", async () => {
    const start = new Date(2030, 2, 4).toISOString();
    renderEdit(server.seed({ title: "Trip", start, end: new Date(2030, 2, 6, 23, 59).toISOString(), allDay: true }));
    const earlier = await reloadAfterClash();
    expect(earlier).toHaveTextContent("Date: Monday 4 March to Wednesday 6 March");
    expect(earlier).toHaveTextContent("Time: All day");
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
        start: seeded.start,
        end: seeded.end,
        allDay: false,
        timeZone: TEST_TIME_ZONE,
        people: [],
        repeat: null,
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
    expect(screen.getByRole("group", { name: "Your earlier text" })).toHaveTextContent("For: Everyone");
    expect(titleInput()).toHaveValue("Changed by bob");
    expect(screen.queryByRole("alert")).toBeNull();

    await userEvent.click(saveButton());
    await vi.waitFor(() => expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ title: "Changed by bob", version: 3 })));
  });

  test("the earlier text names the people it was for", async () => {
    renderEdit(server.seed({ title: "Swimming", start: at(4, 9), end: at(4, 10), people: [1, 2] }));
    server.failNext(409);
    await editTitleAndSave();
    await userEvent.click(await screen.findByRole("button", { name: "Reload their version" }));
    expect(screen.getByRole("group", { name: "Your earlier text" })).toHaveTextContent("For: alice, bob");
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

describe("EventForm on one date of a series", () => {
  /** The second Monday of a weekly series that starts on the page's 4 March, as the views hold it. */
  async function secondMonday(): Promise<CalendarEvent> {
    const repeat = { freq: "week" as const, every: 1, days: [0], monthBy: "date" as const, ends: "never" as const };
    const series = server.seed({ title: "Choir", start: at(4, 9), end: at(4, 10), timeZone: TEST_TIME_ZONE, repeat });
    const response = await server.fetch(`/api/events/${series.id}?occurrenceDate=2030-03-11`);
    return (await response.json()) as CalendarEvent;
  }

  test("saves that date alone", async () => {
    renderEdit(await secondMonday());
    await userEvent.type(titleInput(), " practice");

    expect(await savedEvent()).toMatchObject({ title: "Choir practice", start: at(11, 9), repeat: null });

    expect(server.changeLog()[0]).toMatchObject({ scope: "one", occurrenceDate: "2030-03-11" });
    expect(server.events().find((event) => event.repeat !== null)?.title).toBe("Choir");
  });

  test("reloads that date after a clash", async () => {
    renderEdit(await secondMonday());
    server.failNext(409);
    await userEvent.click(saveButton());

    await userEvent.click(await screen.findByRole("button", { name: "Reload their version" }));

    await vi.waitFor(() => expect(screen.getByRole("group", { name: "Your earlier text" })).toBeInTheDocument());
    expect(dateInput()).toHaveValue("2030-03-11");
  });
});

describe("EventForm repeat fields", () => {
  const repeatSelect = () => screen.getByRole("combobox", { name: "Repeats" });
  const summaryLine = () => repeatSelect().closest(".event-form__repeat")!.querySelector(".event-form__summary")!;

  /** Saturday 12 December 2026, the date of the design's examples. */
  function renderOn(date: Date) {
    render(<EventForm mode="new" initialDate={date} onSaved={onSaved} onClose={onClose} />, { wrapper: TestSession });
  }

  async function choose(label: string) {
    await userEvent.selectOptions(repeatSelect(), label);
  }

  test("sits between the date and time fields and Who is it for, and offers each choice", () => {
    renderNew();
    const fields = [endTimeInput(), repeatSelect(), screen.getByRole("group", { name: "Who is it for" })];
    for (let index = 1; index < fields.length; index += 1) {
      expect(fields[index - 1].compareDocumentPosition(fields[index])).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    }
    expect(within(repeatSelect()).getAllByRole("option").map((option) => option.textContent)).toEqual([
      "Does not repeat",
      "Every day",
      "Every week",
      "Every month",
      "Every year",
      "Custom…",
    ]);
    expect(repeatSelect()).toHaveValue("none");
  });

  test("keeps a line for the rule in words while there is none, so that nothing below it moves", () => {
    renderNew();
    expect(summaryLine()).toHaveTextContent("");
    expect(summaryLine()).toHaveAttribute("aria-live", "polite");
    expect(readComponentCss("../editing/EventForm")).toMatch(/\.event-form__summary\s*\{\s*min-height: 1lh;/);
  });

  test("Every week on a Saturday says so in words", async () => {
    renderOn(new Date(2026, 11, 12));
    await choose("Every week");
    expect(summaryLine()).toHaveTextContent("Every week on Sat");
  });

  test("Custom offers the number and unit, weekday toggles and the ends", async () => {
    renderOn(new Date(2026, 11, 12));
    await choose("Custom…");
    expect(screen.getByLabelText("Repeat every")).toHaveValue(1);
    expect(screen.getByLabelText("Unit")).toHaveValue("week");
    expect(screen.getByRole("button", { name: "Saturday" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Monday" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("radio", { name: "Never" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "On date" })).not.toBeChecked();
    expect(screen.getByRole("radio", { name: "After" })).not.toBeChecked();
    expect(screen.getByLabelText("Number of times")).toHaveValue(10);
  });

  test("the summary follows the custom fields", async () => {
    renderOn(new Date(2026, 11, 12));
    await choose("Custom…");
    change(screen.getByLabelText("Repeat every"), "2");
    await userEvent.click(screen.getByRole("button", { name: "Monday" }));
    await userEvent.click(screen.getByRole("radio", { name: "After" }));
    change(screen.getByLabelText("Number of times"), "6");
    expect(summaryLine()).toHaveTextContent("Every 2 weeks on Mon, Sat, 6 times");
    expect(screen.getByLabelText("Unit")).toHaveDisplayValue("weeks");
  });

  test("monthly offers the day of the month and the weekday of it", async () => {
    renderOn(new Date(2026, 11, 12));
    await choose("Custom…");
    await userEvent.selectOptions(screen.getByLabelText("Unit"), "month");
    const where = screen.getByLabelText("Repeats on");
    expect(within(where).getAllByRole("option").map((option) => option.textContent)).toEqual(["Day 12", "The second Saturday"]);
    await userEvent.selectOptions(where, "The second Saturday");
    expect(summaryLine()).toHaveTextContent("Every month on the second Saturday");
  });

  test("yearly says which day it repeats on and to change the date above", async () => {
    renderOn(new Date(2026, 11, 12));
    await choose("Custom…");
    await userEvent.selectOptions(screen.getByLabelText("Unit"), "year");
    expect(screen.getByText("Repeats on 12 December. Change the date above to move it.")).toBeInTheDocument();
  });

  test("a new event with a weekly repeat is saved as a series without a scope", async () => {
    renderOn(new Date(2030, 2, 4));
    await userEvent.type(titleInput(), "Choir");
    await choose("Every week");
    const saved = await savedEvent();
    expect(saved).toMatchObject({ repeat: { freq: "week", days: [0] } });
    expect(server.changeLog()[0]).toMatchObject({ scope: null, occurrenceDate: null });
  });

  test("a one-off may be given a repeat", async () => {
    renderEdit();
    await choose("Every day");
    expect(await savedEvent()).toMatchObject({ id: seeded.id, repeat: { freq: "day", every: 1 } });
  });

  test("a series' rule opens as a preset only when it is nothing more", async () => {
    const plain = { freq: "week" as const, every: 1, days: [0], monthBy: "date" as const, ends: "never" as const };
    const first = server.seed({ title: "Choir", start: at(4, 9), end: at(4, 10), timeZone: TEST_TIME_ZONE, repeat: plain });
    const second = server.seed({
      title: "Bins",
      start: at(4, 9),
      end: at(4, 10),
      timeZone: TEST_TIME_ZONE,
      repeat: { ...plain, every: 2 },
    });
    const open = async (event: CalendarEvent) => (await (await server.fetch(`/api/events/${event.id}?occurrenceDate=2030-03-04`)).json()) as CalendarEvent;

    const { unmount } = render(<EventForm mode="edit" event={await open(first)} onSaved={onSaved} onClose={onClose} />, { wrapper: TestSession });
    await userEvent.click(screen.getByRole("radio", { name: "All events" }));
    expect(repeatSelect()).toHaveValue("week");
    unmount();

    render(<EventForm mode="edit" event={await open(second)} onSaved={onSaved} onClose={onClose} />, { wrapper: TestSession });
    await userEvent.click(screen.getByRole("radio", { name: "All events" }));
    expect(repeatSelect()).toHaveValue("custom");
    expect(screen.getByLabelText("Repeat every")).toHaveValue(2);
  });
});

describe("EventForm custom repeat validation", () => {
  const describedBy = (control: HTMLElement) => control.getAttribute("aria-describedby");

  async function startCustom(date = new Date(2030, 2, 6)) {
    render(<EventForm mode="new" initialDate={date} onSaved={onSaved} onClose={onClose} />, { wrapper: TestSession });
    await userEvent.type(titleInput(), "Choir");
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Repeats" }), "Custom…");
  }

  test("an interval below 1 sends no request and is linked to the field", async () => {
    await startCustom();
    change(screen.getByLabelText("Repeat every"), "0");
    await userEvent.click(saveButton());
    expect(server.requestCount()).toBe(0);
    expect(screen.getByLabelText("Repeat every")).toHaveAccessibleDescription("Say how often it repeats, 1 or more.");
    expect(screen.getByLabelText("Repeat every")).toBeInvalid();
  });

  test("no weekday sends no request and says to pick one", async () => {
    await startCustom();
    await userEvent.click(screen.getByRole("button", { name: "Wednesday" }));
    await userEvent.click(saveButton());
    expect(server.requestCount()).toBe(0);
    const message = screen.getByText("Pick at least one day to repeat on.");
    const group = screen.getByRole("group", { name: "Repeats on" });
    expect(describedBy(group)).toBe(message.id);
  });

  test("a count below 1 sends no request and is linked to the field", async () => {
    await startCustom();
    await userEvent.click(screen.getByRole("radio", { name: "After" }));
    change(screen.getByLabelText("Number of times"), "0");
    await userEvent.click(saveButton());
    expect(server.requestCount()).toBe(0);
    expect(screen.getByLabelText("Number of times")).toHaveAccessibleDescription("Say how many times it happens, 1 or more.");
  });

  test("a repeat end before the first day sends no request and is linked to the field", async () => {
    await startCustom();
    change(screen.getByLabelText("Repeat end date"), "2030-03-05");
    await userEvent.click(saveButton());
    expect(server.requestCount()).toBe(0);
    expect(screen.getByLabelText("Repeat end date")).toHaveAccessibleDescription("Pick a repeat end date on or after the first day.");
  });

  test("a series that starts on a Wednesday, on Mondays only, ending the next day gives no date", async () => {
    await startCustom();
    await userEvent.click(screen.getByRole("button", { name: "Wednesday" }));
    await userEvent.click(screen.getByRole("button", { name: "Monday" }));
    change(screen.getByLabelText("Repeat end date"), "2030-03-07");
    await userEvent.click(saveButton());
    expect(server.requestCount()).toBe(0);
    expect(screen.getByText("Pick a repeat end date on or after the first day.")).toBeInTheDocument();
  });

  test("fixing the rule and saving again sends the request", async () => {
    await startCustom();
    change(screen.getByLabelText("Repeat every"), "0");
    await userEvent.click(saveButton());
    change(screen.getByLabelText("Repeat every"), "2");
    expect(screen.queryByText("Say how often it repeats, 1 or more.")).toBeNull();
    expect(await savedEvent()).toMatchObject({ repeat: { freq: "week", every: 2 } });
  });

  test("a monthly weekday option names the rule's own weekday number while the date is unchanged", async () => {
    // 23 February 2030 is the fourth Saturday and the last one, and the series was made on "last".
    const last = { freq: "month" as const, every: 1, days: [], monthBy: "weekday" as const, nth: 5, ends: "never" as const };
    const series = server.seed({
      title: "Book club",
      start: new Date(2030, 1, 23, 19).toISOString(),
      end: null,
      timeZone: TEST_TIME_ZONE,
      repeat: last,
    });
    const occurrence = (await (await server.fetch(`/api/events/${series.id}?occurrenceDate=2030-02-23`)).json()) as CalendarEvent;
    renderEdit(occurrence);
    await userEvent.click(screen.getByRole("radio", { name: "All events" }));
    const where = screen.getByLabelText("Repeats on");
    expect(within(where).getAllByRole("option").map((option) => option.textContent)).toEqual(["Day 23", "The last Saturday"]);
    expect(screen.getByRole("combobox", { name: "Repeats" })).toHaveTextContent("Custom…");

    change(dateInput(), "2030-02-16");
    expect(within(screen.getByLabelText("Repeats on")).getAllByRole("option").map((option) => option.textContent)).toEqual([
      "Day 16",
      "The third Saturday",
    ]);
  });
});

describe("EventForm on a series occurrence", () => {
  const weekly = { freq: "week" as const, every: 1, days: [0], monthBy: "date" as const, ends: "never" as const };

  async function seedChoir(repeat = weekly) {
    const series = server.seed({ title: "Choir", start: at(4, 9), end: at(4, 10), timeZone: TEST_TIME_ZONE, repeat });
    return series;
  }

  async function occurrence(id: number, date: string): Promise<CalendarEvent> {
    return (await (await server.fetch(`/api/events/${id}?occurrenceDate=${date}`)).json()) as CalendarEvent;
  }

  /** The stored events other than the one every test starts with. */
  const others = () => server.events().filter((event) => event.id !== seeded.id);

  const scopeOption = (name: string) => screen.getByRole("radio", { name });

  test("opens on This event, with the choice labelled above the fields and no repeat field", async () => {
    const series = await seedChoir();
    renderEdit(await occurrence(series.id, "2030-03-11"));
    const group = screen.getByRole("radiogroup", { name: "This event repeats. Change or delete" });
    expect(within(group).getAllByRole("radio").map((radio) => radio.textContent)).toEqual([
      "This event",
      "This and following",
      "All events",
    ]);
    expect(scopeOption("This event")).toHaveAttribute("aria-checked", "true");
    expect(group.compareDocumentPosition(titleInput())).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(dateInput()).toHaveValue("2030-03-11");
    expect(screen.queryByRole("combobox", { name: "Repeats" })).toBeNull();
    expect(screen.getByText("Only this date changes. Pick another choice above to change how it repeats.")).toBeInTheDocument();
  });

  test("a one-off has no such choice", () => {
    renderEdit();
    expect(screen.queryByRole("radiogroup")).toBeNull();
  });

  test("All events shows the series' rule", async () => {
    const series = await seedChoir();
    renderEdit(await occurrence(series.id, "2030-03-11"));
    await userEvent.click(scopeOption("All events"));
    expect(screen.getByRole("combobox", { name: "Repeats" })).toHaveValue("week");
    expect(screen.getByText("Every week on Mon")).toBeInTheDocument();
    expect(screen.queryByText(/Only this date changes/)).toBeNull();
  });

  test("This event saves that date alone, with no rule", async () => {
    const series = await seedChoir();
    renderEdit(await occurrence(series.id, "2030-03-11"));
    await userEvent.type(titleInput(), " practice");
    expect(await savedEvent()).toMatchObject({ title: "Choir practice", repeat: null });
    expect(server.changeLog()[0]).toMatchObject({ scope: "one", occurrenceDate: "2030-03-11" });
  });

  test("All events with the rule changed changes the whole series and keeps its first date", async () => {
    const series = await seedChoir();
    renderEdit(await occurrence(series.id, "2030-03-11"));
    await userEvent.click(scopeOption("All events"));
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Repeats" }), "Custom…");
    change(screen.getByLabelText("Repeat every"), "2");
    expect(await savedEvent()).toMatchObject({ id: series.id, start: at(4, 9), repeat: { freq: "week", every: 2, days: [0] } });
    expect(server.changeLog()[0]).toMatchObject({ scope: "all", occurrenceDate: "2030-03-11" });
    expect(others()).toHaveLength(1);
  });

  test("This and following ends the series before the date and starts a new one", async () => {
    const series = await seedChoir();
    renderEdit(await occurrence(series.id, "2030-03-11"));
    await userEvent.click(scopeOption("This and following"));
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Repeats" }), "Every day");
    await savedEvent();
    expect(server.changeLog()[0]).toMatchObject({ scope: "following", occurrenceDate: "2030-03-11" });
    const stored = others();
    expect(stored).toHaveLength(2);
    expect(stored.find((event) => event.id === series.id)?.repeat).toMatchObject({ ends: "date", until: "2030-03-10" });
    expect(stored.find((event) => event.id !== series.id)).toMatchObject({ start: at(11, 9), repeat: { freq: "day" } });
  });

  test("an unchanged save for all events leaves the series as it was", async () => {
    const series = await seedChoir();
    renderEdit(await occurrence(series.id, "2030-03-11"));
    await userEvent.click(scopeOption("All events"));
    await savedEvent();
    expect(others()).toMatchObject([{ id: series.id, start: at(4, 9), end: at(4, 10), repeat: weekly }]);
  });

  test("Delete gives the chosen scope to the caller", async () => {
    const series = await seedChoir();
    const onDelete = vi.fn();
    const event = await occurrence(series.id, "2030-03-11");
    render(<EventForm mode="edit" event={event} onSaved={onSaved} onClose={onClose} onDelete={onDelete} />, { wrapper: TestSession });
    await userEvent.click(scopeOption("This and following"));
    await userEvent.click(screen.getByRole("button", { name: "Delete event" }));
    expect(onDelete).toHaveBeenCalledWith(event, "following");
  });

  test("reloading after a clash shows that occurrence as now saved, on This event", async () => {
    const series = await seedChoir();
    renderEdit(await occurrence(series.id, "2030-03-11"));
    await userEvent.click(scopeOption("All events"));
    // Another editor renames the series first.
    await server.fetchAs("bob")(`/api/events/${series.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "Choir (bob)",
        start: series.start,
        end: series.end,
        allDay: false,
        timeZone: TEST_TIME_ZONE,
        people: [],
        repeat: weekly,
        scope: "all",
        occurrenceDate: "2030-03-04",
        version: 1,
      }),
    });
    await userEvent.click(saveButton());
    await userEvent.click(await screen.findByRole("button", { name: "Reload their version" }));
    await vi.waitFor(() => expect(titleInput()).toHaveValue("Choir (bob)"));
    expect(dateInput()).toHaveValue("2030-03-11");
    expect(scopeOption("This event")).toHaveAttribute("aria-checked", "true");
  });

  test("reloading after the date was deleted says it was deleted and keeps the text", async () => {
    const series = await seedChoir();
    renderEdit(await occurrence(series.id, "2030-03-11"));
    await userEvent.type(titleInput(), " practice");
    await server.fetchAs("bob")(`/api/events/${series.id}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ version: 1, scope: "one", occurrenceDate: "2030-03-11" }),
    });
    await userEvent.click(saveButton());
    await userEvent.click(await screen.findByRole("button", { name: "Reload their version" }));
    expect(await screen.findByText(/Someone deleted this event/)).toBeInTheDocument();
    expect(titleInput()).toHaveValue("Choir practice");
  });

  test("the earlier text lists the repeat when it differs from the saved one", async () => {
    renderEdit();
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Repeats" }), "Every week");
    server.failNext(409);
    await userEvent.click(saveButton());
    await userEvent.click(await screen.findByRole("button", { name: "Reload their version" }));
    const earlier = await screen.findByRole("group", { name: "Your earlier text" });
    expect(earlier).toHaveTextContent("Repeats: Every week on Mon");
    expect(screen.getByRole("combobox", { name: "Repeats" })).toHaveValue("none");
  });

  test("the earlier text leaves the repeat out when it is the saved one", async () => {
    renderEdit();
    server.failNext(409);
    await userEvent.click(saveButton());
    await userEvent.click(await screen.findByRole("button", { name: "Reload their version" }));
    expect(await screen.findByRole("group", { name: "Your earlier text" })).not.toHaveTextContent("Repeats:");
  });
});

describe("EventForm on a series from another time zone", () => {
  const SERIES_ZONE = "Europe/London";
  const saturdays = { freq: "week" as const, every: 1, days: [5], monthBy: "date" as const, ends: "never" as const };

  beforeEach(() => {
    vi.stubEnv("TZ", "America/New_York");
  });

  afterEach(() => {
    vi.stubEnv("TZ", TEST_TIME_ZONE);
    vi.unstubAllEnvs();
  });

  /** A London Saturday series that starts just after midnight, which is Friday evening in New York. */
  async function openSaturdaySeries(timeZone = SERIES_ZONE) {
    const series = server.seed({
      title: "Market",
      start: "2030-03-09T00:30:00.000Z",
      end: "2030-03-09T01:30:00.000Z",
      timeZone,
      repeat: saturdays,
    });
    // Saturday 16 March in London.
    const response = await server.fetch(`/api/events/${series.id}?occurrenceDate=2030-03-16`);
    renderEdit((await response.json()) as CalendarEvent);
    await userEvent.click(screen.getByRole("radio", { name: "All events" }));
    return series;
  }

  const others = () => server.events().filter((event) => event.id !== seeded.id);

  async function weekdaysAfterSave() {
    await savedEvent();
    const { repeat } = others()[0];
    return repeat?.days;
  }

  test("a rule change keeps the Saturdays in London", async () => {
    await openSaturdaySeries();
    expect(screen.getByRole("combobox", { name: "Repeats" })).toHaveValue("week");
    expect(screen.getByText("Every week on Fri")).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Repeats" }), "Custom…");
    await userEvent.click(screen.getByRole("radio", { name: "After" }));
    change(screen.getByLabelText("Number of times"), "8");

    expect(await weekdaysAfterSave()).toEqual([5]);
    expect(others()[0]).toMatchObject({ timeZone: SERIES_ZONE, repeat: { ends: "count", count: 8 } });
  });

  test("a time change keeps the dates removed earlier removed", async () => {
    const series = await openSaturdaySeries();
    // Someone removed the Saturday after, 23 March, before this change.
    await server.fetchAs("bob")(`/api/events/${series.id}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ version: 1, scope: "one", occurrenceDate: "2030-03-23" }),
    });
    const stored = others()[0];
    cleanup();
    const response = await server.fetch(`/api/events/${series.id}?occurrenceDate=2030-03-16`);
    renderEdit((await response.json()) as CalendarEvent);
    await userEvent.click(screen.getByRole("radio", { name: "All events" }));
    expect(stored.version).toBe(2);

    change(timeInput(), "21:00");
    await savedEvent();

    const range = { from: "2030-03-01T00:00:00.000Z", to: "2030-04-10T00:00:00.000Z" };
    const listed = (await (await server.fetch(`/api/events?${new URLSearchParams(range)}`)).json()) as { events: CalendarEvent[] };
    const market = listed.events.filter((event) => event.id === series.id);
    expect(market.map((event) => event.occurrenceDate)).toEqual(["2030-03-09", "2030-03-16", "2030-03-30", "2030-04-06"]);
    expect(market[1].start).toBe("2030-03-16T01:00:00.000Z");
  });

  test("an unchanged save sends the series back as stored", async () => {
    await openSaturdaySeries();
    expect(await weekdaysAfterSave()).toEqual([5]);
    expect(others()[0]).toMatchObject({ start: "2030-03-09T00:30:00.000Z", timeZone: SERIES_ZONE });
  });

  test("an all-day series keeps its Saturdays and its zone when its rule changes", async () => {
    const series = server.seed({
      title: "Fair",
      start: "2030-03-09T00:00:00.000Z",
      end: "2030-03-09T23:59:00.000Z",
      allDay: true,
      timeZone: SERIES_ZONE,
      repeat: saturdays,
    });
    const response = await server.fetch(`/api/events/${series.id}?occurrenceDate=2030-03-16`);
    renderEdit((await response.json()) as CalendarEvent);
    await userEvent.click(screen.getByRole("radio", { name: "All events" }));
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Repeats" }), "Custom…");
    change(screen.getByLabelText("Repeat every"), "2");

    await savedEvent();

    expect(others()[0]).toMatchObject({
      start: "2030-03-09T00:00:00.000Z",
      end: "2030-03-09T23:59:00.000Z",
      timeZone: SERIES_ZONE,
      repeat: { every: 2, days: [5] },
    });
  });
});
