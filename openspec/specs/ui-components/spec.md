# ui-components Specification

## Purpose
Defines the shared React components and the page shell that every calendar screen is built from, and the accessibility behaviour each one must have.

## Requirements

### Requirement: Button
The system SHALL provide a Button that triggers an action, supports a disabled state, and has a tap target of at least 44 px by 44 px on touch devices.

#### Scenario: Activation
- **WHEN** a visitor presses Enter or Space on a focused Button, or taps it
- **THEN** its action runs once

#### Scenario: Disabled
- **WHEN** a Button is disabled
- **THEN** it does not run its action and is announced as disabled

### Requirement: ViewSelector
The system SHALL provide a ViewSelector with the options Month, Week and Day, exactly one of which is selected, and each option has a tap target of at least 44 px on touch devices.

#### Scenario: Choosing a view
- **WHEN** a visitor selects Week
- **THEN** Week becomes the selected option, the other two are not selected, and the change is reported to the screen

#### Scenario: Selected state is not colour only
- **WHEN** an option is selected
- **THEN** screen readers announce it as selected

### Requirement: Switch
The system SHALL provide a Switch for an on or off setting, operable by Space and by tap, that exposes its state to screen readers.

#### Scenario: Toggling
- **WHEN** a visitor presses Space on a focused Switch that is off
- **THEN** it turns on and is announced as on

### Requirement: EventChip text for screen readers
The system SHALL provide an EventChip that shows an event title and carries its category name as text that screen readers announce, so the category is never conveyed by colour alone.

#### Scenario: Category as text
- **WHEN** an EventChip for an event in the category "Work" is rendered
- **THEN** its accessible text contains both the title and the word "Work"

#### Scenario: Chip contrast
- **WHEN** an EventChip is shown in either theme
- **THEN** its text and background tokens meet a contrast of at least 4.5:1

### Requirement: EditorBadge
The system SHALL provide an EditorBadge that shows a person's initials in a ring of that person's colour and has the full name as its accessible name. One person SHALL keep the same colour everywhere.

#### Scenario: Name shown
- **WHEN** an EditorBadge is rendered with the name "alice"
- **THEN** "A" is visible and "alice" is announced

#### Scenario: Initials and name
- **WHEN** an EditorBadge is rendered with the name "Alice Doe"
- **THEN** "AD" is visible and "Alice Doe" is announced

#### Scenario: Same colour everywhere
- **WHEN** the same name is shown in the header and in the change list
- **THEN** both badges have the same ring colour

### Requirement: ConfirmDialog behaviour
The system SHALL provide a ConfirmDialog that is a modal dialog with an accessible name, moves focus into itself when opened, keeps Tab inside itself, closes on Escape as a cancel, and returns focus to the element that opened it.

#### Scenario: Open and close
- **WHEN** a ConfirmDialog opens and the visitor presses Escape
- **THEN** it closes without confirming and focus returns to the opening element

#### Scenario: Focus stays inside
- **WHEN** the dialog is open and focus is on its last control and the visitor presses Tab
- **THEN** focus moves to its first control

#### Scenario: Confirming
- **WHEN** the visitor activates the confirm button
- **THEN** the confirm action runs once and the dialog closes

### Requirement: Page shell
The system SHALL provide a page shell whose header holds the wordmark, previous, next, the period title, Today, the view selector, the dark mode toggle, the Admin link for admins, the device's name and "Add event" on tablet and desktop, with a content area and a legend of event categories.

#### Scenario: Placeholder present
- **WHEN** the shell is rendered for a device named "alice"
- **THEN** it shows "This device" and "alice", and nothing there can be activated

#### Scenario: Header on desktop
- **WHEN** the shell is shown at 1440 px
- **THEN** every listed header control is present

#### Scenario: Header on phone
- **WHEN** the shell is shown at 390 px
- **THEN** the header holds the title, previous, next and Today, and a strip below it reads "This device: <name>" with the Admin link for admins

### Requirement: Legend visible on every screen size
The legend SHALL be visible on a desktop-width screen and on a phone-width screen, and each entry SHALL show its category name as text next to its colour.

#### Scenario: Phone width
- **WHEN** the shell is shown at a 360 px wide screen
- **THEN** the legend is visible and lists every category by name

### Requirement: Tap targets on touch devices
Every interactive component SHALL be at least 44 px high and wide on devices whose primary pointer is touch.

#### Scenario: Touch device
- **WHEN** the components are rendered under a coarse-pointer setting
- **THEN** each interactive element measures at least 44 px in both directions

### Requirement: Button variants
The system SHALL give buttons three looks: primary for the one main action of a view, default for the others, and danger for a destructive action.

#### Scenario: One main action
- **WHEN** the calendar page is shown
- **THEN** only the add-event button is primary

#### Scenario: Quiet and bold destructive actions
- **WHEN** the event form offers delete and the confirm dialog opens
- **THEN** the form's delete is danger-coloured text and the dialog's confirm is filled in the danger colour

### Requirement: Event categories
The system SHALL offer the categories Work, Social, Home, Travel and Other, and SHALL show any other stored category in the Other style with its own text.

#### Scenario: Older category
- **WHEN** an event has the category "meeting"
- **THEN** it shows in the Other style and its accessible text contains "meeting"
