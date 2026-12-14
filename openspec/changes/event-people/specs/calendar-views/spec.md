## MODIFIED Requirements

### Requirement: Month view
The system SHALL show a month view as a grid of days with each day's events as chips, reading events from the API. The grid SHALL expose ARIA grid semantics with day cells as grid cells.

#### Scenario: Events appear on their day
- **WHEN** the month view opens for a month that has events
- **THEN** each event the people filter shows appears as a chip in the cell of its day

#### Scenario: Grid is keyboard navigable
- **WHEN** a user presses an arrow key with a day cell focused
- **THEN** focus moves to the neighbouring day cell

### Requirement: Who changed an event
The day view SHALL mark each event with the badge of its last editor and say "Last changed by" with the first name. The month and week views SHALL show no editor badge.

#### Scenario: Day row
- **WHEN** the day view lists an event for Everyone last changed by "Bob Smith"
- **THEN** its row shows the time, the title, "Everyone" and "Last changed by Bob"

#### Scenario: Month chip
- **WHEN** the month view shows an event
- **THEN** its chip shows who it is for and no editor badge
