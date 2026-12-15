## MODIFIED Requirements

### Requirement: List events in a range
The system SHALL answer `GET /api/events?from=<ISO>&to=<ISO>` with status 200 and a JSON body `{ "events": [...] }` holding each event that overlaps the range, ordered by start. An event without an end SHALL overlap only a range that holds its start.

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

### Requirement: Create an event
The system SHALL answer `POST /api/events` with a JSON body of title, start, end, allDay, timeZone and people by creating the event and returning status 201 and the event at version 1. `people`, `end` and `timeZone` SHALL be required, `end` being a date-time or `null` and `timeZone` an IANA zone name. An all-day end SHALL NOT be before the start. A timed end SHALL be later than the start and on the same day in `timeZone`.

#### Scenario: Valid create
- **WHEN** a registered device posts a valid event
- **THEN** the response is 201 with the stored event, and one "added" change-log row exists

#### Scenario: No end
- **WHEN** a timed event is posted with `end` as `null`
- **THEN** it is stored and read back with `end` as `null`

#### Scenario: Invalid body
- **WHEN** the body lacks a title, `people`, `end` or `timeZone`, its zone is unknown, or `people` holds an unknown id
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
