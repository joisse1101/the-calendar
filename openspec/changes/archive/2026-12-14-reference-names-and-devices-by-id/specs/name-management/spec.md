# Spec Delta

## ADDED Requirements

### Requirement: A removed device stays removed
The system SHALL keep a removed device only for the logs. It SHALL not list it, count it or let it be removed again, and it SHALL treat the browser that held it as a new device.

#### Scenario: Not listed
- **WHEN** a name has one registered device and one removed device
- **THEN** the admin page lists one device and the Disable dialog counts one

#### Scenario: Removed again
- **WHEN** an admin request removes a device that was already removed
- **THEN** the response is 404 and no log entry is stored

#### Scenario: Old browser returns
- **WHEN** the browser of a removed device asks for its state
- **THEN** it receives a new identity and the state `pending` with a code

#### Scenario: Many waiting devices
- **WHEN** so many new devices ask for a code that the oldest waiting ones are discarded
- **THEN** every removed device is kept and the logs still read the same
