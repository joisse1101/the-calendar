## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Upgrade for repeats
The system SHALL keep every stored row when it adds repeats. Existing events SHALL NOT repeat, their last editor SHALL be the one of their newest log entry, and existing log entries SHALL have no scope.

#### Scenario: Upgrade
- **WHEN** a database with events and log entries is opened by the new version
- **THEN** every event is there without a rule and names the same last editor as before
