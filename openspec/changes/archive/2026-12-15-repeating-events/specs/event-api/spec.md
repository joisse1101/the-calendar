## MODIFIED Requirements

### Requirement: List events in a range
The system SHALL answer `GET /api/events?from=<ISO>&to=<ISO>` with status 200 and `{ "events": [...] }` holding each event and each occurrence of a series that overlaps the range, ordered by start. An event without an end SHALL overlap only a range that holds its start. A range longer than 100 days SHALL be refused.

#### Scenario: Events in range
- **WHEN** a client asks for a month that holds two events
- **THEN** the response is 200 and lists those two events, earliest start first

#### Scenario: Missing or bad range
- **WHEN** `from` or `to` is missing or is not a valid date-time
- **THEN** the response is 400 with an error body

#### Scenario: Span into the range
- **WHEN** an all-day event runs from the last day of a month into the next and the next month is asked for
- **THEN** it is listed

#### Scenario: No end, started earlier
- **WHEN** an event without an end started before the range
- **THEN** it is not listed

#### Scenario: Occurrences
- **WHEN** a weekly series is asked for over four weeks
- **THEN** four entries share its id and version, each with its own `occurrenceDate`

#### Scenario: Range too long
- **WHEN** the range is longer than 100 days
- **THEN** the response is 400

### Requirement: Create an event
The system SHALL answer `POST /api/events` with a JSON body of title, start, end, allDay, timeZone, people and repeat by creating the event and returning status 201 and the event at version 1. `people`, `end`, `timeZone` and `repeat` SHALL be required. An all-day end SHALL NOT be before the start. A timed end SHALL be later than the start and on the same day in `timeZone`.

#### Scenario: Valid create
- **WHEN** a registered device posts a valid event
- **THEN** the response is 201 with the stored event, and one "added" change-log row exists

#### Scenario: No end
- **WHEN** a timed event is posted with `end` as `null`
- **THEN** it is stored and read back with `end` as `null`

#### Scenario: Invalid body
- **WHEN** the body lacks a title, `people`, `end`, `timeZone` or `repeat`, its zone is unknown, or `people` holds an unknown id
- **THEN** the response is 400, naming the bad field, and nothing is stored

#### Scenario: Timed end on another day
- **WHEN** a timed event is posted whose end is at its start, before it, or on a later day in `timeZone`
- **THEN** the response is 400 naming `end`

#### Scenario: Same day in the zone, not in UTC
- **WHEN** a timed event in "Pacific/Auckland" starts and ends on one local day that crosses midnight UTC
- **THEN** it is accepted

#### Scenario: Editor in the body
- **WHEN** a device named "bob" posts an event whose body names the editor "alice"
- **THEN** the event is created and the log row holds "bob"

#### Scenario: Rule with no date
- **WHEN** the rule ends on a date before its first occurrence
- **THEN** the response is 400 naming `repeat`

## ADDED Requirements

### Requirement: Event answer
Every event the API answers SHALL have `repeat` (a rule or `null`), `occurrenceDate` (a date, `null` when the answer is not one occurrence) and `updatedBy` (the name id of the last editor, or `null`). `GET /api/events/:id?occurrenceDate=<date>` SHALL answer that occurrence, or 404 when the series has none on that date.

#### Scenario: One-off
- **WHEN** an event without a rule is read
- **THEN** `repeat` and `occurrenceDate` are `null`

#### Scenario: Series read by id
- **WHEN** a series is read without `occurrenceDate`
- **THEN** the stored event is answered with its rule and `occurrenceDate` `null`

#### Scenario: Removed date
- **WHEN** a deleted occurrence is asked for
- **THEN** the response is 404

### Requirement: Scoped change and delete
`PUT` and `DELETE` of a repeating event SHALL require `scope` (`one`, `following` or `all`) and `occurrenceDate`, and SHALL refuse both for an event that does not repeat. With scope `one` a change's `repeat` SHALL be `null`. A stale version SHALL get 409 before either is checked.

#### Scenario: Another zone for the series
- **WHEN** a change with scope `following` or `all` names a `timeZone` other than the series'
- **THEN** the response is 400 and nothing changes

#### Scenario: Scope missing
- **WHEN** a repeating event is deleted with only its version
- **THEN** the response is 400 and nothing changes

#### Scenario: Scope on a one-off
- **WHEN** a change to an event without a rule names a scope
- **THEN** the response is 400 and nothing changes

#### Scenario: No occurrence on that date
- **WHEN** `occurrenceDate` is not a date of the series
- **THEN** the response is 400 and nothing changes
