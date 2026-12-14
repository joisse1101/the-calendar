## MODIFIED Requirements

### Requirement: Event record
The system SHALL store each event with an id, title, start, end, all-day flag, integer version, created time and updated time, and with the names it is for, if it is not for Everyone. It SHALL store no category.

#### Scenario: New event gets first version
- **WHEN** an event is created
- **THEN** it is stored with version 1 and with created and updated times set to the current time

#### Scenario: Required fields
- **WHEN** an event is stored without a title, start or end
- **THEN** the store rejects it and nothing is saved

#### Scenario: Deleted event
- **WHEN** an event that names two people is deleted
- **THEN** nothing about who it was for remains, and the two names remain

### Requirement: Upgrade keeps existing data
The system SHALL keep every stored event, change-log entry, name and device when it upgrades an earlier database, and each log entry SHALL read as before, except that a name takes the capitals of its stored form. Event categories are the one thing an upgrade discards.

#### Scenario: Upgrade
- **WHEN** a database with events, log entries, names and devices is opened by the new version
- **THEN** the same events, entries, names and devices are there, and registered devices stay registered

#### Scenario: Name typed with other capitals
- **WHEN** an old entry holds "Alice" and the stored name is "alice"
- **THEN** the entry shows "alice"
