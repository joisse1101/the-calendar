# Spec Delta

## MODIFIED Requirements

### Requirement: Editing as name picker
The page SHALL show an "Editing as" control with the current name. Activating it SHALL open a list of people, with the current one marked, and a field for another name. On a phone the list is a sheet titled "Who is editing?". Choosing or dismissing SHALL close it.

#### Scenario: Open the menu
- **WHEN** the visitor activates the "Editing as" control
- **THEN** the list opens, says "Everything you change is saved under this name." and marks the current person

#### Scenario: Close the menu
- **WHEN** the menu is open and the visitor picks a name or dismisses it
- **THEN** the menu closes and the control shows the current name

### Requirement: Name is sent with every write
The client SHALL send the current name with every event add, edit and delete.

#### Scenario: Add event with name
- **WHEN** the visitor, editing as "alice", adds an event
- **THEN** the add request carries the name "alice"

#### Scenario: No name chosen
- **WHEN** the visitor has chosen no name and saves an event
- **THEN** the write uses the name "Alice Doe", which the control already shows
