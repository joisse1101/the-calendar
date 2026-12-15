# event-repeats Specification

## Purpose
Defines how an event repeats: the rules a person can choose, the dates they give, and what changing or deleting part of a series does.

## Requirements

### Requirement: Repeat rules
A repeating event SHALL carry a rule of a frequency (day, week, month or year) and an interval of 1 to 999, ending never, on a date (included) or after 1 to 999 times. A weekly rule names one or more weekdays; a monthly rule repeats on the day of the month or on the nth weekday. A rule that gives no date SHALL be refused.

#### Scenario: Every two weeks on two days
- **WHEN** a series starts Tuesday 1 December 2026, every 2 weeks on Tuesday and Thursday
- **THEN** its dates are 1, 3, 15, 17, 29 and 31 December

#### Scenario: Start day not chosen
- **WHEN** a weekly series starts on a Wednesday and only Monday is chosen
- **THEN** its first occurrence is the following Monday

#### Scenario: After N times
- **WHEN** a weekly series ends after 6 times
- **THEN** it has six dates and no seventh

#### Scenario: Until a date
- **WHEN** a daily series ends on 5 December
- **THEN** 5 December is its last date

### Requirement: Dates that do not exist
A monthly repeat on day 29, 30 or 31 SHALL skip months without that day, a yearly repeat on 29 February SHALL happen in leap years only, and a repeat on a 5th weekday SHALL mean the last such weekday of the month. A skipped date SHALL NOT count towards "after N times".

#### Scenario: Day 31
- **WHEN** a series repeats monthly from 31 January 2027
- **THEN** the next dates are 31 March and 31 May

#### Scenario: 29 February
- **WHEN** a series repeats yearly from 29 February 2028
- **THEN** the next date is 29 February 2032

#### Scenario: Fifth weekday
- **WHEN** a series repeats monthly on the nth weekday from 29 December 2026, a 5th Tuesday
- **THEN** the next dates are 26 January and 23 February 2027

### Requirement: Wall-clock time across daylight saving
A repeat SHALL keep its local start and end time in the event's stored time zone. A local time a clock change skips SHALL move forward by the skipped length, and one it repeats SHALL take the earlier.

#### Scenario: Spring forward
- **WHEN** a weekly 18:00 event in "Europe/London" spans 28 March 2027
- **THEN** every occurrence starts at 18:00 London time

#### Scenario: Skipped time
- **WHEN** a daily 01:30 event in "Europe/London" reaches 28 March 2027
- **THEN** that day's occurrence starts at 02:30 and the next at 01:30

#### Scenario: Repeated time
- **WHEN** a daily 01:30 event reaches 31 October 2027
- **THEN** that day's occurrence is the first of the two 01:30s

### Requirement: Changing part of a series
A change to a series SHALL apply to one occurrence, to it and the following ones, or to all. One SHALL remove that date from the series and keep the change as a separate event. Following SHALL end the series the day before and start a new one; from the first date it acts as all.

#### Scenario: One event
- **WHEN** one occurrence's title is changed
- **THEN** that date shows the new title and every other date the old

#### Scenario: This and following
- **WHEN** the third of six occurrences is renamed for this and following
- **THEN** two keep the old title and four have the new one

#### Scenario: All events moved
- **WHEN** all events of a Saturday weekly series are moved one day later from any occurrence
- **THEN** the series starts a day later and repeats on Sundays

#### Scenario: Time changed for all
- **WHEN** only the time is changed for all events
- **THEN** every occurrence has the new time and dates removed earlier stay removed

#### Scenario: Shifted date
- **WHEN** the occurrence a clock change moved to 02:30 is renamed for this and following
- **THEN** the later dates stay at 01:30

#### Scenario: Moved on a weekly series
- **WHEN** this and following of a Saturday series are moved one day later
- **THEN** the moved date is the new series' first and the series repeats on Sundays

#### Scenario: Last weekday moved
- **WHEN** all events of a last-Tuesday series are moved to the last Wednesday of a month
- **THEN** they repeat on the last Wednesday

#### Scenario: Name disabled since
- **WHEN** one occurrence of a series that names a disabled name is renamed
- **THEN** the separate event still names it

### Requirement: Deleting part of a series
Deleting one SHALL remove that date only, following SHALL end the series the day before it (from the first date it deletes the series), and all SHALL delete the series. A series left with no date SHALL be deleted.

#### Scenario: One date
- **WHEN** one occurrence is deleted
- **THEN** the others remain

#### Scenario: Following
- **WHEN** the third occurrence is deleted for this and following
- **THEN** only the first two remain

### Requirement: One version for a series
A series SHALL have one version. Every change or delete of any part SHALL name it and raise it, and a stale one SHALL be refused.

#### Scenario: Two editors
- **WHEN** two people open different occurrences and one saves
- **THEN** the other's save is refused as out of date
