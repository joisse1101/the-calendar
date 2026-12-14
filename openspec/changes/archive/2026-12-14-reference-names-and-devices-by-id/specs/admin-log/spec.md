# Spec Delta

## ADDED Requirements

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
