# event-storage Specification

## Purpose
Defines what the calendar stores for each event and for each change to an event, and the rules that keep the two records consistent.

## Requirements

### Requirement: Event record
The system SHALL store each event with an id, title, category, start, end, all-day flag, integer version, created time and updated time.

#### Scenario: New event gets first version
- **WHEN** an event is created
- **THEN** it is stored with version 1 and with created and updated times set to the current time

#### Scenario: Required fields
- **WHEN** an event is stored without a title, start or end
- **THEN** the store rejects it and nothing is saved

### Requirement: Valid time range
The system SHALL store an event only when its end is the same as or later than its start.

#### Scenario: End before start
- **WHEN** an event has an end earlier than its start
- **THEN** the store rejects it and nothing is saved

### Requirement: Version increases on every edit
The system SHALL raise an event's version by exactly 1 each time the event is edited, and SHALL set its updated time.

#### Scenario: Edit with the current version
- **WHEN** an event at version 3 is edited by a save that names version 3
- **THEN** the event is stored at version 4

#### Scenario: Edit with a stale version
- **WHEN** an event at version 4 is edited by a save that names version 3
- **THEN** the edit is refused as a version conflict and the event stays at version 4

### Requirement: Delete needs the current version
The system SHALL delete an event only when the delete names the event's current version.

#### Scenario: Delete with a stale version
- **WHEN** a delete names version 2 and the event is at version 3
- **THEN** the delete is refused as a version conflict and the event remains

### Requirement: Change-log row per change
The system SHALL record one change-log row for every event add, edit and delete, holding an id, the event id, the editor name, the action (added, edited or removed), the event title at that moment and the time of the change.

#### Scenario: Row for an edit
- **WHEN** an event is edited and the editor name is "alice"
- **THEN** a row with action "edited", editor "alice" and the new title is recorded

#### Scenario: Row survives delete
- **WHEN** an event is deleted
- **THEN** its change-log rows remain, and the "removed" row holds the title the event had

### Requirement: Event change and log row are atomic
The system SHALL write the event change and its change-log row in one database transaction, so both happen or neither does.

#### Scenario: Log write fails
- **WHEN** the change-log row cannot be written during an event add
- **THEN** the event is not stored either

### Requirement: Upgrade keeps existing data
The system SHALL keep every stored event and change-log entry when it upgrades a database made before devices existed.

#### Scenario: Upgrade
- **WHEN** a database with events and log entries is opened by the new version
- **THEN** all of them are unchanged, with the editor names they had

### Requirement: Editor name comes from the device
The system SHALL store on each change-log row the name of the device that made the change, as text, and SHALL keep that text when the name or the device is later disabled or removed.

#### Scenario: Name of the device
- **WHEN** a device named "alice" adds an event
- **THEN** the log row holds "alice"

#### Scenario: Device removed afterwards
- **WHEN** that device is removed
- **THEN** the row still holds "alice"
