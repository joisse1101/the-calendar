# event-storage Specification

## Purpose
Defines what the calendar stores for each event and for each change to an event, and the rules that keep the two records consistent.

## Requirements

### Requirement: Event record
The system SHALL store each event with an id, title, start, optional end, all-day flag, optional time zone, optional repeat rule, integer version, created time, updated time and last editor, and with the names it is for, if it is not for Everyone. A series is one record plus its removed dates. It SHALL store no category.

#### Scenario: New event gets first version
- **WHEN** an event is created
- **THEN** it is stored with version 1 and with created and updated times set to the current time

#### Scenario: Required fields
- **WHEN** an event is stored without a title or a start
- **THEN** the store rejects it and nothing is saved

#### Scenario: Deleted event
- **WHEN** a series that names two people and has a removed date is deleted
- **THEN** nothing about its people or removed dates remains, and the two names remain

### Requirement: Valid time range
The system SHALL store an event only when it has no end or its end is the same as or later than its start.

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
The system SHALL record one change-log row for every event add, edit and delete, holding an id, the event id, a reference to the editor's stored name, the action (added, edited or removed), the event title at that moment and the time of the change.

#### Scenario: Row for an edit
- **WHEN** an event is edited and the editor name is "alice"
- **THEN** a row with action "edited" and the new title is recorded, and it refers to the stored name "alice"

#### Scenario: Row survives delete
- **WHEN** an event is deleted
- **THEN** its change-log rows remain, and the "removed" row holds the title the event had

### Requirement: Event change and log row are atomic
The system SHALL write the event change and its change-log row in one database transaction, so both happen or neither does.

#### Scenario: Log write fails
- **WHEN** the change-log row cannot be written during an event add
- **THEN** the event is not stored either

### Requirement: Upgrade keeps existing data
The system SHALL keep every stored event, change-log entry, name and device when it upgrades an earlier database, and each log entry SHALL read as before, except that a name takes the capitals of its stored form. An upgrade SHALL discard only event categories and the end of each timed event that lasts exactly one hour. An id that was used SHALL NOT be given to a new event.

#### Scenario: Upgrade
- **WHEN** a database with events, log entries, names and devices is opened by the new version
- **THEN** the same events, entries, names and devices are there, and registered devices stay registered

#### Scenario: Derived end
- **WHEN** a timed event from before lasts exactly one hour
- **THEN** it has no end afterwards

#### Scenario: Other ends
- **WHEN** an event from before is all-day, lasts another length or spans days
- **THEN** its end is unchanged

#### Scenario: Id of a deleted event
- **WHEN** the newest event was deleted before the upgrade and an event is created after it
- **THEN** the new event has a higher id than the deleted one

#### Scenario: Name typed with other capitals
- **WHEN** an old entry holds "Alice" and the stored name is "alice"
- **THEN** the entry shows "alice"

### Requirement: Editor name comes from the device
The system SHALL record on each change-log row the name of the device that made the change, as a reference to the stored name, and SHALL keep showing that name when the name is disabled or the device is removed.

#### Scenario: Name of the device
- **WHEN** a device named "alice" adds an event
- **THEN** the log shows "alice" for that change

#### Scenario: Device removed afterwards
- **WHEN** that device is removed
- **THEN** the log still shows "alice" for that change

### Requirement: Upgrade adds names found only in the change log
The system SHALL add each editor name in the change log that matches no stored name, ignoring case, as a disabled name without the admin right, once per name.

#### Scenario: Name typed before registration
- **WHEN** the change log holds "Someone" twice and "someone" once, and no such name is stored
- **THEN** one disabled name is added and all three entries refer to it

### Requirement: Upgrade stops on a row it cannot convert
The system SHALL undo the upgrade and refuse to start when a stored row cannot be converted without guessing, and SHALL report every such row by its table, its id and the reason.

#### Scenario: Unreadable entries
- **WHEN** two admin-log entries refer to a name that is not stored
- **THEN** the server does not start, both rows are reported and no stored data has changed

#### Scenario: Fixed and started again
- **WHEN** the reported rows are corrected and the server starts again
- **THEN** the upgrade runs from the beginning and the calendar opens

### Requirement: Upgrade for repeats
The system SHALL keep every stored row when it adds repeats. Existing events SHALL NOT repeat, their last editor SHALL be the one of their newest log entry, and existing log entries SHALL have no scope.

#### Scenario: Upgrade
- **WHEN** a database with events and log entries is opened by the new version
- **THEN** every event is there without a rule and names the same last editor as before
