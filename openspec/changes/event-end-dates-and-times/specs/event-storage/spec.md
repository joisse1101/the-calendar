## MODIFIED Requirements

### Requirement: Event record
The system SHALL store each event with an id, title, start, optional end, all-day flag, optional time zone, integer version, created time and updated time, and with the names it is for, if it is not for Everyone. It SHALL store no category.

#### Scenario: New event gets first version
- **WHEN** an event is created
- **THEN** it is stored with version 1 and with created and updated times set to the current time

#### Scenario: Required fields
- **WHEN** an event is stored without a title or a start
- **THEN** the store rejects it and nothing is saved

#### Scenario: Deleted event
- **WHEN** an event that names two people is deleted
- **THEN** nothing about who it was for remains, and the two names remain

### Requirement: Valid time range
The system SHALL store an event only when it has no end or its end is the same as or later than its start.

#### Scenario: End before start
- **WHEN** an event has an end earlier than its start
- **THEN** the store rejects it and nothing is saved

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
