## MODIFIED Requirements

### Requirement: Button variants
The system SHALL give buttons three looks: primary for the one main action of a view or an open sheet, default for the others, and danger for a destructive action.

#### Scenario: One main action
- **WHEN** the calendar page is shown with no sheet or dialog open
- **THEN** only the add-event button is primary

#### Scenario: Quiet and bold destructive actions
- **WHEN** the event form offers delete and the confirm dialog opens
- **THEN** the form's delete is danger-coloured text and the dialog's confirm is filled in the danger colour

### Requirement: Page shell
The system SHALL provide a page shell whose header holds the wordmark, previous, next, the period title, Today, the view selector, the dark mode toggle, the Admin link for admins, the device's name and "Add event" on tablet and desktop, with a content area.

#### Scenario: Placeholder present
- **WHEN** the shell is rendered for a device named "alice"
- **THEN** it shows "This device" and "alice", and nothing there can be activated

#### Scenario: Header on desktop
- **WHEN** the shell is shown at 1440 px
- **THEN** every listed header control is present

#### Scenario: Header on phone
- **WHEN** the shell is shown at 390 px
- **THEN** the header holds the title, previous, next and Today, and a strip below it reads "This device: <name>" with the dark switch and, for admins, the Admin link

## ADDED Requirements

### Requirement: EventChip shows who an event is for
The system SHALL provide an EventChip that shows an event title, an optional time and marks of the people, on a tint of their colour, and that announces the names as text.

#### Scenario: Names as text
- **WHEN** an EventChip for an event for "alice" is rendered
- **THEN** its accessible text contains both the title and "alice"

#### Scenario: Chip contrast
- **WHEN** an EventChip is shown in either theme
- **THEN** its text and background tokens meet a contrast of at least 4.5:1

## REMOVED Requirements

### Requirement: EventChip text for screen readers
**Reason**: It announced the category, which is removed.
**Migration**: "EventChip shows who an event is for" replaces it.

### Requirement: Legend visible on every screen size
**Reason**: The legend listed categories, which are removed.
**Migration**: None.

### Requirement: Event categories
**Reason**: Categories are removed everywhere.
**Migration**: The upgrade drops stored categories.
