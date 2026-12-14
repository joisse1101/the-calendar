# Spec Delta

## MODIFIED Requirements

### Requirement: Change-log row per change
The system SHALL record one change-log row for every event add, edit and delete, holding an id, the event id, a reference to the editor's stored name, the action (added, edited or removed), the event title at that moment and the time of the change.

#### Scenario: Row for an edit
- **WHEN** an event is edited and the editor name is "alice"
- **THEN** a row with action "edited" and the new title is recorded, and it refers to the stored name "alice"

#### Scenario: Row survives delete
- **WHEN** an event is deleted
- **THEN** its change-log rows remain, and the "removed" row holds the title the event had

### Requirement: Editor name comes from the device
The system SHALL record on each change-log row the name of the device that made the change, as a reference to the stored name, and SHALL keep showing that name when the name is disabled or the device is removed.

#### Scenario: Name of the device
- **WHEN** a device named "alice" adds an event
- **THEN** the log shows "alice" for that change

#### Scenario: Device removed afterwards
- **WHEN** that device is removed
- **THEN** the log still shows "alice" for that change

### Requirement: Upgrade keeps existing data
The system SHALL keep every stored event, change-log entry, name and device when it upgrades an earlier database, and each log entry SHALL read as before, except that a name takes the capitals of its stored form.

#### Scenario: Upgrade
- **WHEN** a database with events, log entries, names and devices is opened by the new version
- **THEN** the same events, entries, names and devices are there, and registered devices stay registered

#### Scenario: Name typed with other capitals
- **WHEN** an old entry holds "Alice" and the stored name is "alice"
- **THEN** the entry shows "alice"

## ADDED Requirements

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
