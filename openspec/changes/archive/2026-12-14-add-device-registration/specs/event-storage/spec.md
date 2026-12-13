# Spec Delta

## REMOVED Requirements

### Requirement: Editor name is a label
**Reason**: The name now comes from a registered device and decides what that device can reach, so it is no longer a free label.
**Migration**: See "Editor name comes from the device". Stored names are kept as they are.

## ADDED Requirements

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
