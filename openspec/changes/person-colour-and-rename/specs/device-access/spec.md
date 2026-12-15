# Spec Delta

## MODIFIED Requirements

### Requirement: Device state
The system SHALL answer `POST /api/device/session` with the device's state: `pending` with its code and expiry, `registered` with its name, its name id, its admin right and every name with its id, disabled flag and colour in id order, or `blocked` when its name is disabled. This SHALL be the only API request that an unregistered or blocked device is served.

#### Scenario: New device
- **WHEN** a browser with no identity asks for its state
- **THEN** it receives an identity and the state `pending` with a code

#### Scenario: Registered device
- **WHEN** a registered device under an enabled name asks for its state
- **THEN** it receives `registered` with its name, its name id, whether it is an admin and the list of names, each with its colour

#### Scenario: Blocked device
- **WHEN** a device whose name is disabled asks for its state
- **THEN** it receives `blocked` and no code
