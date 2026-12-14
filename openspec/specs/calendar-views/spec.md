# calendar-views Specification

## Purpose
Defines the month, week and day views of the shared calendar at desktop width, so that anyone can see every event on the days they care about.

## Requirements

### Requirement: Month view
The system SHALL show a month view as a grid of days with each day's events as chips, reading events from the API. The grid SHALL expose ARIA grid semantics with day cells as grid cells.

#### Scenario: Events appear on their day
- **WHEN** the month view opens for a month that has events
- **THEN** each event appears as a chip in the cell of its day

#### Scenario: Grid is keyboard navigable
- **WHEN** a user presses an arrow key with a day cell focused
- **THEN** focus moves to the neighbouring day cell

### Requirement: Week view
The system SHALL show a week view as one real list per day, with the events of that day in time order.

#### Scenario: Events listed in time order
- **WHEN** the week view opens for a week with several events on one day
- **THEN** that day's list shows them ordered by start time

### Requirement: Day view
The system SHALL show a day view as a real list of the events of one day in time order.

#### Scenario: Day shows its events
- **WHEN** a user opens the day view for a day with events
- **THEN** every event of that day is listed once

### Requirement: Empty-day state
The day view and the phone day list SHALL say "Nothing planned for this day." for a day without events, the week view SHALL say "Nothing planned this week." for a week without events, and month cells stay empty.

#### Scenario: Day without events
- **WHEN** the day view opens for a day with no events
- **THEN** the message and an "Add event" button are shown

#### Scenario: Week without events
- **WHEN** the week view opens for a week with no events
- **THEN** one week message and "Add event" are shown above the columns

### Requirement: Switching views and dates
The system SHALL let the user switch between month, week and day views and move to the previous period, the next period and today, keeping the chosen date.

#### Scenario: Switch from month to day
- **WHEN** the user chooses a day in the month view and selects the day view
- **THEN** the day view opens for that date

### Requirement: Loading and error display
The system SHALL show a loading indicator while events it cannot yet show are fetched, and a retry action when the fetch fails. After a first successful load the view SHALL stay on screen while another range loads, without the previous range's events and without saying the range is empty.

#### Scenario: First load
- **WHEN** the page opens and the events have not arrived
- **THEN** a loading indicator is shown in place of the view

#### Scenario: Move to a range not seen before
- **WHEN** a user moves to the next period and its events have not arrived
- **THEN** the view of the new period stays on screen with no events, no event count and no empty message

#### Scenario: Indicator moves nothing
- **WHEN** another range is loading after the first successful load
- **THEN** the loading indicator is announced to assistive technology and takes no space in the page

#### Scenario: Fetch fails
- **WHEN** the events request fails for a range that was never read
- **THEN** an error message and a retry action are shown and no events of another range are shown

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

### Requirement: Ranges seen before
The system SHALL show the events of a range it has already read as soon as that range is chosen again, and SHALL read the range again in the background. A successful save or delete SHALL make it forget the ranges it is not showing.

#### Scenario: Return to a period
- **WHEN** a user moves to the next month and back again
- **THEN** the first month's events are on screen before the new read answers

#### Scenario: Someone else changed the period
- **WHEN** a user returns to a period that another person has changed since it was read
- **THEN** the remembered events show first and are replaced by the new ones when the read answers

#### Scenario: After a save
- **WHEN** a user saves or deletes an event and then moves to another period seen before
- **THEN** that period is read as a range not seen before

#### Scenario: Background read fails
- **WHEN** reading a remembered range again fails with an answer from the server
- **THEN** the remembered events stay and an error message with a retry action is shown
