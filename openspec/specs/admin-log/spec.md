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
