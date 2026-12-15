# Spec Delta

## MODIFIED Requirements

### Requirement: EditorBadge
The system SHALL provide an EditorBadge that shows a person's initials in a ring of that person's stored colour, a neutral ring when the person has none, and has the full name as its accessible name. One person SHALL keep the same colour everywhere.

#### Scenario: Name shown
- **WHEN** an EditorBadge is rendered with the name "alice"
- **THEN** "A" is visible and "alice" is announced

#### Scenario: Initials and name
- **WHEN** an EditorBadge is rendered with the name "Alice Doe"
- **THEN** "AD" is visible and "Alice Doe" is announced

#### Scenario: Same colour everywhere
- **WHEN** the same name is shown in the header and in the change list
- **THEN** both badges have the same ring colour

#### Scenario: Stored colour
- **WHEN** the session lists "alice" with the colour teal
- **THEN** her badge ring is the teal token in both themes

### Requirement: Page shell
The system SHALL provide a page shell whose header holds the wordmark, previous, next, the period title, Today, the view selector, the profile control and "Add event" on tablet and desktop, with a content area. The header SHALL have no dark mode toggle and no Admin button. On a phone the header holds the title, previous, next and Today only.

#### Scenario: Placeholder present
- **WHEN** the shell is rendered for a device named "alice"
- **THEN** it shows "This device" and "alice" in a control that opens Settings

#### Scenario: Header on desktop
- **WHEN** the shell is shown at 1440 px
- **THEN** every listed header control is present and no dark mode or Admin control is

#### Scenario: Header on phone
- **WHEN** the shell is shown at 390 px
- **THEN** the header holds the title, previous, next and Today, and no strip sits below it
