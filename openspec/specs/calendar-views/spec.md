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
The system SHALL show an empty-day state with a way to add an event when a day has no events.

#### Scenario: Day without events
- **WHEN** the day view opens for a day with no events
- **THEN** the empty-day message and an add-event action are shown

### Requirement: Switching views and dates
The system SHALL let the user switch between month, week and day views and move to the previous period, the next period and today, keeping the chosen date.

#### Scenario: Switch from month to day
- **WHEN** the user chooses a day in the month view and selects the day view
- **THEN** the day view opens for that date

### Requirement: Loading and error display
The system SHALL show a loading indicator while events are fetched and a retry action when the fetch fails.

#### Scenario: Fetch fails
- **WHEN** the events request fails
- **THEN** an error message and a retry action are shown and no stale events are shown as current
