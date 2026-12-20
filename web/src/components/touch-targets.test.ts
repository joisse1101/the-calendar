import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { hasCoarseTarget, readComponentCss } from "./cssRules";

const INTERACTIVE_COMPONENTS: Array<[stylesheet: string, selector: string]> = [
  ["Button", ".button"],
  ["ViewSelector", ".view-selector__option"],
  ["Switch", ".switch"],
  ["Sheet", ".sheet__close"],
  ["TabBar", ".tab-bar__tab"],
  ["../views/PhoneCalendar", ".phone-calendar__day"],
  ["../views/PhoneCalendar", ".phone-calendar__add"],
  ["IconButton", ".icon-button"],
  ["ConfirmDialog", ".confirm-dialog__button"],
  ["../views/MonthView", ".month-view__cell"],
  ["../views/MonthView", ".month-view__more"],
  ["../views/WeekView", ".week-view__date"],
  ["../views/EventButton", ".event-button"],
  ["../views/CalendarPage", ".calendar-page__nav"],
  ["../editing/EventForm", ".event-form__input"],
  ["../editing/EventForm", ".event-form__reload"],
  ["../editing/EventForm", ".event-form__weekday"],
  ["../editing/EventForm", ".event-form__radio"],
  ["../editing/EventForm", ".event-form__clear::before"],
  ["../settings/ProfileControl", ".profile-control__button"],
  ["PeoplePicker", ".people-picker__toggle"],
  ["../views/PeopleFilterButton", ".filter-button"],
  ["../views/CameraThumbnails", ".camera-thumbs__thumb"],
];

describe("tap targets on touch devices", () => {
  test.each(INTERACTIVE_COMPONENTS)("%s sets the 44 px minimum under the coarse pointer for %s", (stylesheet, selector) => {
    expect(hasCoarseTarget(readComponentCss(stylesheet), selector)).toBe(true);
  });
});

describe("no sideways scroll down to 320 px", () => {
  const css = readComponentCss("PageShell");

  test("the page never grows wider than the screen", () => {
    expect(css).toMatch(/html,\s*body\s*\{[^}]*max-width:\s*100%;[^}]*overflow-x:\s*hidden;/);
    expect(css).toMatch(/\.page-shell\s*\{[^}]*max-width:\s*100%;/);
  });

  test("the content column can shrink and long words wrap", () => {
    expect(css).toMatch(/\.page-shell__content\s*\{[^}]*min-width:\s*0;[^}]*overflow-wrap:\s*anywhere;/);
  });

  test("the calendar and its side panel use shrinkable grid columns", () => {
    expect(css).toContain("grid-template-columns: minmax(0, 1fr) var(--rail-w)");
    const narrow = css.slice(css.indexOf("@media (max-width: 1023px)"));
    expect(narrow).toContain("grid-template-columns: minmax(0, 1fr);");
  });

  test("the page keeps the tab bar height free at phone width", () => {
    const phone = css.slice(css.indexOf("@media (max-width: 639px)"));
    expect(phone).toMatch(/\.page-shell\s*\{\s*padding-bottom:\s*var\(--tabbar-h\);/);
    expect(readComponentCss("TabBar")).toContain("min-height: var(--tabbar-h)");
  });
});

describe("the repeat fields of the event form", () => {
  const css = readComponentCss("../editing/EventForm");
  const rule = (selector: string) => css.match(new RegExp(`\\n${selector.replace(".", "\\.")}\\s*\\{([^}]*)\\}`))?.[1] ?? "";

  test("a radio row is a tap high, 6rem wide token, normal weight, with a 1.125rem button", () => {
    expect(rule(".event-form__radio")).toMatch(/min-height:\s*var\(--tap\)/);
    expect(rule(".event-form__radio")).toMatch(/min-width:\s*var\(--radio-width\)/);
    expect(rule(".event-form__radio")).toMatch(/font-weight:\s*400/);
    expect(rule(".event-form__radio input")).toMatch(/width:\s*var\(--radio-size\)/);
    expect(css.slice(css.indexOf("@media (pointer: coarse)"))).toMatch(/\.event-form__radio\s*\{\s*min-width:\s*var\(--radio-width\)/);
  });

  test("the Repeat every label is as bold as the other labels", () => {
    const source = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../editing/RepeatFields.tsx"), "utf8");
    expect(source).toMatch(/className="event-form__label">Repeat every</);
  });
});
