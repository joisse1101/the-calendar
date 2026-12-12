# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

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

### Requirement: Page shell
The system SHALL provide a page shell whose header holds the wordmark, previous, next, the period title, Today, the view selector, the "Editing as" control, the dark mode toggle and "Add event" on tablet and desktop, with a content area and a legend of event categories.

#### Scenario: Placeholder present
- **WHEN** the shell is rendered
- **THEN** the header shows a working, focusable "Editing as" control

#### Scenario: Header on desktop
- **WHEN** the shell is shown at 1440 px
- **THEN** every listed header control is present

#### Scenario: Header on phone
- **WHEN** the shell is shown at 390 px
- **THEN** the header holds the title, previous, next and Today, and "Editing as" is a strip below it
