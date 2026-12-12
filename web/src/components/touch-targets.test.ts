import { describe, expect, test } from "vitest";
import { hasCoarseTarget, readComponentCss } from "./cssRules";

const INTERACTIVE_COMPONENTS: Array<[stylesheet: string, selector: string]> = [
  ["Button", ".button"],
  ["ViewSelector", ".view-selector__option"],
  ["Switch", ".switch"],
  ["Sheet", ".sheet__close"],
  ["TabBar", ".tab-bar__tab"],
  ["../views/PhoneCalendar", ".phone-calendar__day"],
  ["../views/PhoneCalendar", ".phone-calendar__nav"],
  ["ThemeToggle", ".theme-toggle"],
  ["ConfirmDialog", ".confirm-dialog__button"],
  ["../views/MonthView", ".month-view__cell"],
  ["../views/WeekView", ".week-view__date"],
  ["../views/EventButton", ".event-button"],
  ["../views/CalendarPage", ".calendar-page__nav"],
  ["../editing/EventForm", ".event-form__input"],
  ["../editing/EditorPicker", ".editor-picker__toggle"],
  ["../editing/EditorPicker", ".editor-picker__action"],
  ["../editing/EditorPicker", ".editor-picker__input"],
];

describe("tap targets on touch devices", () => {
  test.each(INTERACTIVE_COMPONENTS)("%s sets the 44 px minimum under the coarse pointer for %s", (stylesheet, selector) => {
    expect(hasCoarseTarget(readComponentCss(stylesheet), selector)).toBe(true);
  });
});
