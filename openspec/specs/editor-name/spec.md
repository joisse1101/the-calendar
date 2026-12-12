# editor-name Specification

## Purpose
Lets a visitor pick an "Editing as" name so the shared calendar can say who made each change, without sign-in. The name is a label only and never proves identity.

## Requirements

### Requirement: Editing as name picker
The page SHALL show an "Editing as" control with the current name. Activating it SHALL open a list of people, with the current one marked, and a field for another name. On a phone the list is a sheet titled "Who is editing?". Choosing or dismissing SHALL close it.

#### Scenario: Open the menu
- **WHEN** the visitor activates the "Editing as" control
- **THEN** the list opens, says "Everything you change is saved under this name." and marks the current person

#### Scenario: Close the menu
- **WHEN** the menu is open and the visitor picks a name or dismisses it
- **THEN** the menu closes and the control shows the current name

### Requirement: Name is remembered in the browser
The client SHALL store the chosen name in the browser and reuse it on later visits.

#### Scenario: Reload keeps the name
- **WHEN** the visitor chooses a name and reloads the page
- **THEN** the control shows the same name

### Requirement: Name is sent with every write
The client SHALL send the current name with every event add, edit and delete.

#### Scenario: Add event with name
- **WHEN** the visitor, editing as "alice", adds an event
- **THEN** the add request carries the name "alice"

#### Scenario: No name chosen
- **WHEN** the visitor has chosen no name and saves an event
- **THEN** the write uses the name "Alice Doe", which the control already shows

### Requirement: Name validation
The server SHALL trim the name, reject an empty name after trimming and reject a name longer than 60 characters, and SHALL answer a rejected write with a 400 error and change nothing.

#### Scenario: Name too long
- **WHEN** a write arrives with a 41 character name
- **THEN** the server answers 400 and neither the event nor a log entry is stored

#### Scenario: Name with spaces around it
- **WHEN** a write arrives with the name "  bob  "
- **THEN** the server stores the name "bob"

### Requirement: Name never limits access
The system MUST NOT use the name to allow, deny or limit any action, because anyone can type any name.

#### Scenario: Any name may edit any event
- **WHEN** a visitor editing as "carol" edits an event first added by "alice"
- **THEN** the edit succeeds
