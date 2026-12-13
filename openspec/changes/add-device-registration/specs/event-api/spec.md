# Spec Delta

## MODIFIED Requirements

### Requirement: Create an event
The system SHALL answer `POST /api/events` with a JSON body of title, category, start, end and allDay by creating the event and returning status 201 and the event at version 1.

#### Scenario: Valid create
- **WHEN** a registered device posts a valid event
- **THEN** the response is 201 with the stored event, and one "added" change-log row exists

#### Scenario: Invalid body
- **WHEN** the body lacks a title, or its end is before its start
- **THEN** the response is 400, naming the bad field, and nothing is stored

#### Scenario: Editor in the body
- **WHEN** a device named "bob" posts an event whose body names the editor "alice"
- **THEN** the event is created and the log row holds "bob"

### Requirement: Edit an event
The system SHALL answer `PUT /api/events/:id` with the event fields and the `version` the client last saw by saving the edit and returning 200 and the event with its new version.

#### Scenario: Valid edit
- **WHEN** a client puts an edit that names the current version
- **THEN** the response is 200 with version raised by 1, and one "edited" change-log row exists

#### Scenario: Edit of a missing event
- **WHEN** a client puts an edit for an id that does not exist
- **THEN** the response is 404

### Requirement: Delete an event
The system SHALL answer `DELETE /api/events/:id` with a JSON body of `version` by deleting the event and returning status 204.

#### Scenario: Valid delete
- **WHEN** a client deletes with the current version
- **THEN** the response is 204, the event is gone, and one "removed" change-log row exists

### Requirement: Error body shape
The system SHALL return every error as JSON `{ "error": { "code": "<machine code>", "message": "<text>" } }` with status 400, 401, 403, 404, 409 or 429 as the case requires, and 500 for a fault.

#### Scenario: Server fault
- **WHEN** an unexpected fault happens
- **THEN** the response is 500 with the same error shape and no stack trace

## ADDED Requirements

### Requirement: Event endpoints need a registered device
The system SHALL serve the event and change-log endpoints only to a registered device under an enabled name, as `device-access` describes.

#### Scenario: Unregistered client
- **WHEN** a client with no registered identity asks for events
- **THEN** the response is 401 and lists nothing
