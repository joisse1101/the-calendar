# Tasks

Change A must be applied first. Paths below are relative to the client folder that change A creates.

## 1. Test setup and design tokens

- [x] 1.1 Add testing-library packages and the jsdom test environment to the client dev dependencies, installed inside the project only, and verify a trivial component test runs under Vitest.
- [x] 1.2 Create the token stylesheet with placeholder values under final role names, light values at the root and dark values under the dark theme attribute, plus size, type, radius, focus and 44 px target tokens. Satisfies: One shared token stylesheet, Light and dark token sets, Exported design values replace placeholders. Verify with a test that both themes define the same colour names.
- [x] 1.3 Add the contrast test over the list of text and background token pairs, and the focus ring pairs at 3:1, in both themes. Satisfies: Text contrast, Visible focus indicator. Verify the test passes, then fails when a pair value is temporarily lowered.
- [x] 1.4 Add a style check test that component and shell style files contain no literal colour or size. Satisfies: One shared token stylesheet. Verify it passes on the stylesheets and fails on a sample file with a literal colour.

## 2. Theme toggle

- [x] 2.1 Add the head script that sets the theme from the stored choice or the device preference before first paint, with safe handling of blocked storage. Satisfies: Persisted choice, First-visit default, Unavailable storage. Verify with tests for stored dark, device dark with nothing stored, and a storage error.
- [x] 2.2 Add the ThemeToggle component that switches the theme, reports its state to screen readers and stores the choice. Satisfies: Switching themes, Toggle on every screen. Verify with a test that using it flips the attribute, stores the value and exposes the pressed state.

## 3. Components

- [x] 3.1 Add Button with disabled state and the 44 px touch target. Satisfies: Button. Verify with tests for click, Enter, Space, disabled and the target rule.
- [x] 3.2 Add ViewSelector with Month, Week and Day as a radio group. Satisfies: ViewSelector. Verify with tests that selecting Week selects only Week, announces it as selected and works by arrow keys.
- [x] 3.3 Add Switch with its on or off state exposed to screen readers. Satisfies: Switch. Verify with a Space key test and a state announcement test.
- [x] 3.4 Add EventChip that shows the title and the category name as text, using the category token pair. Satisfies: EventChip text for screen readers. Verify with a test that the accessible text contains the title and "Meeting", and that the chip token pairs are in the contrast list.
- [x] 3.5 Add EditorBadge showing an editor name as text. Satisfies: EditorBadge. Verify with a test that the name "alice" is in the document.
- [x] 3.6 Add ConfirmDialog as a modal dialog with an accessible name, focus move on open, Tab containment, Escape as cancel and focus return. Satisfies: ConfirmDialog behaviour. Verify with tests for Escape, Tab wrap, confirm and focus return, stubbing the dialog methods jsdom lacks.

## 4. Page shell

- [x] 4.1 Add the page shell with header title, the "Editing as" placeholder, the ThemeToggle and the content area. Satisfies: Page shell, Toggle on every screen. Verify with a render test that the three header parts are present and the placeholder is focusable.
- [x] 4.2 Add the legend with a fixed example set of categories, each shown as colour plus name, visible at desktop and phone widths. Satisfies: Legend visible on every screen size, Tap targets on touch devices. Verify with a test that every category name is rendered and no rule hides the legend at a narrow width.
- [x] 4.3 Add the touch rule that sets the 44 px minimum for interactive elements under the coarse-pointer query. Satisfies: Tap targets on touch devices. Verify with a test that reads the stylesheet rule and covers every interactive component.

## 5. Docs

- [x] 5.1 Docs task: add wiki/ui-design/overview.md as an overview page with a table of the components, the theme toggle and how to swap in the exported tokens. Verify with python scripts/check_docs.py.
- [x] 5.2 Docs task: add wiki/ui-design/design.md as a design page whose Current design section records the token naming, theme approach, contrast rule and the unchecked items (real device tap size). Verify with python scripts/check_docs.py.
- [x] 5.3 Docs task: modify wiki/_Sidebar.md to list both new pages, modify wiki/Home.md to link the ui-design pages in the right audience sections, and modify CLAUDE.md to add the ui-design row to the routing table. Verify with python scripts/check_docs.py.

## 6. Final check

- [ ] 6.1 Run the whole client test suite with Vitest, including the contrast test, and verify every command exits with code 0.
