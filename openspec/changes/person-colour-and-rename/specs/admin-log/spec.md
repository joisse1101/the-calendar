# Spec Delta

## ADDED Requirements

### Requirement: A rename is recorded with both names
The server SHALL record each rename of a name, by the person or by anyone else, in the same transaction as the change. The entry SHALL keep the old and the new name as text and be listed as "<old> to <new>", so it reads the same after a later rename.

#### Scenario: Member renames themselves
- **WHEN** "alice" renames herself to "Alice B"
- **THEN** the log gains an entry by that person with action `name_renamed` and target "alice to Alice B"; its actor reads as the person's current name, like every other entry

#### Scenario: Renamed twice
- **WHEN** a name goes from "alice" to "Alice B" and then to "Ali"
- **THEN** the two entries read "alice to Alice B" and "Alice B to Ali"

#### Scenario: Name unchanged
- **WHEN** a rename sends the name the person already has, letter for letter
- **THEN** it succeeds and no entry is stored

## MODIFIED Requirements

### Requirement: Entries refer to names and devices
Each admin-log entry SHALL refer to who acted and to the name or device acted on, and SHALL not hold its own copy of a name or a device label, except that a rename entry keeps the old and the new name as text. An entry SHALL keep reading the same after the name is disabled or the device is removed.

#### Scenario: Device removed after it was registered
- **WHEN** "alice" registers "Kitchen tablet" to "bob" and later removes it
- **THEN** the log reads "alice registered Kitchen tablet to bob" and "alice removed the device Kitchen tablet" as the page words these actions
