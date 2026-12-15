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
  ["DeviceAccount", ".device-strip__admin"],
  ["PeoplePicker", ".people-picker__toggle"],
  ["../views/PeopleFilterButton", ".filter-button"],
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
