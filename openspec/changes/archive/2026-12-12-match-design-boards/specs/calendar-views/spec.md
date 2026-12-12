# Spec Delta

## ADDED Requirements

### Requirement: Period title and selected day
The system SHALL title the month view like "December 2026", the week view like "7 to 13 Dec 2026" and the day view like "12 December 2026", and SHALL show the selected day with its event count above the view.

#### Scenario: Selected day
- **WHEN** 12 December is selected and has two events
- **THEN** "Saturday 12 December" and "2 events" are shown

### Requirement: Month cell overflow
A month cell SHALL show at most three events and a "+N more" control that opens the day view.

#### Scenario: Busy day
- **WHEN** a day has five events
- **THEN** three show with "+2 more", and pressing it opens that day

### Requirement: Who changed an event
The month and week views SHALL mark each event with the badge of its last editor, and the day view SHALL also say "Last changed by" with the first name.

#### Scenario: Day row
- **WHEN** the day view lists an event last changed by "Bob Smith"
- **THEN** its row shows the time, title, category name and "Last changed by Bob"

## MODIFIED Requirements

### Requirement: Empty-day state
The day view and the phone day list SHALL say "Nothing planned for this day." for a day without events, the week view SHALL say "Nothing planned this week." for a week without events, and month cells stay empty.

#### Scenario: Day without events
- **WHEN** the day view opens for a day with no events
- **THEN** the message and an "Add event" button are shown

#### Scenario: Week without events
- **WHEN** the week view opens for a week with no events
- **THEN** one week message and "Add event" are shown above the columns
