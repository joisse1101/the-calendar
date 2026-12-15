## ADDED Requirements

### Requirement: Events that span days
An all-day event with an end date SHALL show on every day from its start to its end. A timed event SHALL show on its start day only. In the month and week views a multi-day event SHALL keep one row across the days of each week and join from day to day, and in the month view its title SHALL be written once per week across those days. Where the day view or the phone day list shows it, and in its accessible name, it SHALL say "day n of m".

#### Scenario: Three days
- **WHEN** an all-day event runs from 21 to 23 December
- **THEN** it shows on those three days, on one line in the month view, and the day view of 22 December says "day 2 of 3"

#### Scenario: Across a week
- **WHEN** a multi-day event runs from Sunday to Monday
- **THEN** each week shows its part with the title

#### Scenario: Old timed event over days
- **WHEN** a timed event ends on a later day
- **THEN** it shows on its start day only, with its start time

### Requirement: End times in the views
A timed event with an end SHALL read "<start> to <end>" in the day view, the phone day list and its accessible name, and "<start>–<end>" in the week view. The month view SHALL show the start time only.

#### Scenario: With an end
- **WHEN** an event from 15:00 to 17:00 is in the day view
- **THEN** its time reads "15:00 to 17:00"

#### Scenario: Without an end
- **WHEN** an event without an end is in the week view
- **THEN** its chip shows the start time only

## MODIFIED Requirements

### Requirement: Week view
The system SHALL show a week view as one real list per day, with the day's multi-day events first, then its all-day events, then its timed events in time order.

#### Scenario: Events listed in time order
- **WHEN** the week view opens for a week with several events on one day
- **THEN** that day's list shows the timed ones ordered by start time, after the all-day ones

### Requirement: Day view
The system SHALL show a day view as a real list of the events of one day, multi-day events first, then all-day events, then timed events in time order.

#### Scenario: Day shows its events
- **WHEN** a user opens the day view for a day with events
- **THEN** every event of that day is listed once

### Requirement: Month cell overflow
A month cell SHALL show at most three rows of events and a "+N more" control that counts the events not shown and opens the day view.

#### Scenario: Busy day
- **WHEN** a day has five events
- **THEN** three show with "+2 more", and pressing it opens that day
