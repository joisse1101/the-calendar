## MODIFIED Requirements

### Requirement: Create an event
The system SHALL answer `POST /api/events` with a JSON body of title, start, end, allDay and people by creating the event and returning status 201 and the event at version 1. `people` SHALL be required.

#### Scenario: Valid create
- **WHEN** a registered device posts a valid event
- **THEN** the response is 201 with the stored event, and one "added" change-log row exists

#### Scenario: Invalid body
- **WHEN** the body lacks a title or `people`, its end is before its start, or `people` holds an unknown id
- **THEN** the response is 400, naming the bad field, and nothing is stored

#### Scenario: Editor in the body
- **WHEN** a device named "bob" posts an event whose body names the editor "alice"
- **THEN** the event is created and the log row holds "bob"
