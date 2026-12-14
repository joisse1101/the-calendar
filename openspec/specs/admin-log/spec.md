# admin-log Specification

## Purpose
Keeps a record of what admins did on the admin page, so the calendar's owner can see who changed access and when.

## Requirements

### Requirement: Every admin action is recorded
The server SHALL record who did it, what and when for each name added, disabled, enabled, given or removed the admin right, and each device registered or removed, in the same transaction as the change.

#### Scenario: Register
- **WHEN** "alice" registers "Kitchen tablet" to "bob"
- **THEN** the log gains "alice registered Kitchen tablet to bob" with the time

#### Scenario: Refused action
- **WHEN** an admin request is refused or fails
- **THEN** no entry is stored

#### Scenario: Nothing to change
- **WHEN** an admin request asks for the state a name already has
- **THEN** it succeeds and no entry is stored

### Requirement: Log shown newest first
The admin page SHALL list entries newest first with the actor's badge and first name, the action in its change colour, its target and a short time.

#### Scenario: Order
- **WHEN** two actions were taken
- **THEN** the later one is listed first

#### Scenario: Empty log
- **WHEN** no admin action was taken
- **THEN** the panel says "No admin actions yet. Registering a device or changing a name shows up here."

### Requirement: Entries refer to names and devices
Each admin-log entry SHALL refer to who acted and to the name or device acted on, and SHALL not hold its own copy of a name or a device label. An entry SHALL keep reading the same after the name is disabled or the device is removed.

#### Scenario: Device removed after it was registered
- **WHEN** "alice" registers "Kitchen tablet" to "bob" and later removes it
- **THEN** the log reads "alice registered Kitchen tablet to bob" and "alice removed the device Kitchen tablet" as the page words these actions

### Requirement: Entries from before the upgrade are kept
The system SHALL keep every admin-log entry when it upgrades a database, including entries about devices that were removed before the upgrade.

#### Scenario: Device removed before the upgrade
- **WHEN** an upgraded database holds a registration and a removal of a device that no longer exists
- **THEN** both entries are listed with the same actor, target and time as before

#### Scenario: Removal with no registration entry
- **WHEN** a removed device was registered by hand, so no registration was logged
- **THEN** its removal entry is listed with its label
