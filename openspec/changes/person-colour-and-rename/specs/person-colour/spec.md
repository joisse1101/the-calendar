# Spec Delta

## Purpose

Gives each person one colour of their own, and lets a person change their own name and colour from their device, so the calendar can draw their events and initials in it.

## ADDED Requirements

### Requirement: One colour from twelve
The system SHALL hold at most one colour per name, taken from twelve ids: blue, purple, coral, lime, pink, teal, amber, green, red, indigo, brown and slate. No two names SHALL hold the same colour. Colours SHALL be stored in a `colours` table (`colour_id`, `colour`), seeded with the twelve ids in that order, and a name's colour SHALL be the pairing in `names_to_colours` (`name_id`, `colour_id`), where each `name_id` and each `colour_id` appears at most once; a name with no pairing has no colour.

#### Scenario: Colour is listed
- **WHEN** a registered device asks for its state, or an admin reads the overview
- **THEN** every name is listed with its `colour`, an id from the twelve or null

#### Scenario: Unknown colour
- **WHEN** a request names a colour outside the twelve
- **THEN** the response is 400 and nothing changes

#### Scenario: Pairing constraints
- **WHEN** a second pairing is inserted for the same name, or for the same colour
- **THEN** the database refuses it

#### Scenario: Seeded colours
- **WHEN** the database is set up
- **THEN** `colours` holds the twelve ids, `colour_id` 1 to 12 in the default order

### Requirement: Default colours
Names that exist when the system is upgraded SHALL get a colour by their position in id order, in the order blue, purple, coral, lime, pink, teal, amber, green, red, indigo, brown, slate. A name past the twelfth SHALL have none. A name added later SHALL get the first colour in that order that no name holds, or none when all twelve are held.

#### Scenario: Existing rows kept
- **WHEN** a database from before the colour tables is upgraded
- **THEN** every existing name, device and log row is kept

#### Scenario: Upgrade
- **WHEN** a database with three names is upgraded
- **THEN** they hold blue, purple and coral in id order

#### Scenario: More than twelve names
- **WHEN** a database with thirteen names is upgraded
- **THEN** the thirteenth has no colour and every colour is held once

#### Scenario: New name
- **WHEN** an admin adds a name while blue is held by another person and purple is free
- **THEN** the new name gets purple

### Requirement: A person picks their own colour
A registered device SHALL be able to set the colour of its own name with `PATCH /api/me`, outside the admin routes. A colour held by another name SHALL be refused with 409, code `colour_taken`, and a body that also lists `takenColours`, the colours held by other names.

#### Scenario: Pick a free colour
- **WHEN** a member sends `{ "colour": "teal" }` and nobody holds teal
- **THEN** the response is 200 and the name holds teal from then on

#### Scenario: Taken colour
- **WHEN** a member sends a colour another name holds
- **THEN** the response is 409 with code `colour_taken` and `takenColours`, and the colour is unchanged

#### Scenario: Own colour again
- **WHEN** a member sends the colour their name already holds
- **THEN** the response is 200 and nothing changes

### Requirement: A person renames themselves
A registered device SHALL be able to rename its own name with `PATCH /api/me`, with no admin right. The new name SHALL follow the rules for adding a name: trimmed, 1 to 60 characters, unique without regard to case. Only the device's own name can be changed this way.

#### Scenario: Rename
- **WHEN** a member sends `{ "name": "Alice B" }`
- **THEN** the response is 200 and every device under that name now shows "Alice B"

#### Scenario: Taken name
- **WHEN** the name is the same as another name apart from case
- **THEN** the response is 409 with code `name_taken` and nothing changes

#### Scenario: Case only
- **WHEN** a member renames "alice" to "Alice"
- **THEN** it succeeds, because the name is their own

#### Scenario: Invalid name
- **WHEN** the name is empty after trimming or over 60 characters
- **THEN** the response is 400 and nothing changes

#### Scenario: Nothing to change
- **WHEN** the body holds neither `name` nor `colour`
- **THEN** the response is 400

#### Scenario: Name and colour together
- **WHEN** a member sends both and the colour is taken
- **THEN** the response is 409 and the name is not changed either
