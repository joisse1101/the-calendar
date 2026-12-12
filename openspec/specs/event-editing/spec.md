# event-editing Specification

## Purpose
Defines how anyone creates and edits a calendar event through a form, including validation and the handling of a save that is out of date.

## Requirements

### Requirement: Create an event
The system SHALL provide a form for a new event with the fields of the event schema, and SHALL send the editor name with the save.

#### Scenario: Valid new event
- **WHEN** the user fills the required fields and saves
- **THEN** the event is created, the form closes and the event appears in the current view

### Requirement: Edit an event
The system SHALL open the same form filled with the event's current values and SHALL send the event's version number with the save.

#### Scenario: Valid edit
- **WHEN** the user changes a field and saves
- **THEN** the event is updated with the version sent, and the view shows the new values

### Requirement: Form validation
The system MUST block a save and show a message beside the field when a required field is empty or the end is before the start.

#### Scenario: End before start
- **WHEN** the user sets an end earlier than the start and saves
- **THEN** no request is sent and a message appears beside the end field

### Requirement: Save failure feedback
The system SHALL keep the form open with the user's input and show a message when a save fails, and SHALL show a stale-version message when the server answers 409.

#### Scenario: Stale save
- **WHEN** the server answers 409 to a save
- **THEN** the form stays open with the user's input and a message says the event changed meanwhile and offers to reload it

#### Scenario: Rate limit
- **WHEN** the server answers 429 to a save
- **THEN** the form stays open and a message asks the user to try again shortly

### Requirement: Placeholder editor name
The system SHALL send a default editor name on every write until the editor picker exists.

#### Scenario: Write without a picker
- **WHEN** an event is saved
- **THEN** the request carries the default editor name
