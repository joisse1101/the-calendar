# event-people Specification

## Purpose
Defines who an event is for, how people are chosen, marked and told apart, and how the calendar is filtered by them.

## Requirements

### Requirement: An event is for everyone or for chosen people
Each event SHALL be for Everyone or for one or more of the names an admin manages. The API SHALL express this as `people`, a list of name ids in ascending order, where an empty list means Everyone.

#### Scenario: Two people
- **WHEN** an event is saved for "alice" and "carol"
- **THEN** reading it gives their two ids in `people`

#### Scenario: Existing event
- **WHEN** a database from before this change is upgraded
- **THEN** every event is for Everyone

### Requirement: Stored form of a list of people
When a submitted list differs from the stored one, the system SHALL refuse an unknown id, SHALL refuse a disabled name the event did not already have, and SHALL store a list of exactly all enabled names as Everyone. A list equal to the stored one SHALL be kept unchanged.

#### Scenario: All names chosen
- **WHEN** an event is saved with every enabled name
- **THEN** it is stored as Everyone

#### Scenario: Disabled name added
- **WHEN** a save adds a disabled name to an event
- **THEN** the response is 400 naming `people`, and nothing changes

#### Scenario: Disabled name kept
- **WHEN** an event that names a disabled name is renamed
- **THEN** the save succeeds and the event still names it

#### Scenario: Name added later
- **WHEN** an event is for two of two names, a third is added, and only its title is edited
- **THEN** it is still for those two

### Requirement: Choosing people
The people picker SHALL offer Everyone, Just me and a toggle for each enabled name. With Everyone chosen every enabled name SHALL show as selected, and choosing all or none of them SHALL mean Everyone.

#### Scenario: Deselect from Everyone
- **WHEN** Everyone is chosen and the person presses "bob"
- **THEN** every other enabled name stays selected and "bob" does not

#### Scenario: Last name removed
- **WHEN** only "bob" is selected and the person presses "bob"
- **THEN** Everyone is chosen

#### Scenario: Just me
- **WHEN** a device named "alice" presses "Just me"
- **THEN** only "alice" is selected

#### Scenario: Disabled name
- **WHEN** a name is disabled
- **THEN** no picker offers it, except the form of an event that already names it, where it can be removed

### Requirement: Marks and colours show who
Events SHALL show who they are for with a colour and marks: a group icon for Everyone, otherwise one mark per name up to three and "+N" for the rest. A name's colour SHALL follow its place in id order, one of four. An event for several people SHALL use a neutral colour.

#### Scenario: Four people
- **WHEN** an event for four of five names is shown as a chip
- **THEN** it shows three marks and "+1"

### Requirement: Matching initials are told apart
A mark SHALL be the first letter of a name, or the shortest prefix that no other name starts with when first letters match, counting disabled names too and never ending on a space. The full names SHALL be available as the marks' title and accessible name.

#### Scenario: Same first letter
- **WHEN** the names are "Jane" and "John"
- **THEN** their marks are "Ja" and "Jo"

### Requirement: Colour is not the only cue
Every event SHALL announce who it is for in words, and the day view, the phone day list and the people picker SHALL show the names as text.

#### Scenario: Announced
- **WHEN** an event "Market day" for Everyone is shown
- **THEN** its accessible name contains "Market day" and "Everyone"

### Requirement: Filtering by people
The calendar SHALL be filterable with the same picker. A filtered view SHALL show the events for Everyone and the events that name at least one chosen person, without reading from the server again. The choice SHALL be remembered on the device.

#### Scenario: One person
- **WHEN** the filter is "bob"
- **THEN** events for Everyone and events that name "bob" show, and no others

#### Scenario: Counts follow
- **WHEN** the filter hides every event of the selected day
- **THEN** the day says "Nothing planned"

#### Scenario: Remembered
- **WHEN** the person filters and reloads the page
- **THEN** the same filter applies

#### Scenario: Chosen name disabled
- **WHEN** the only remembered name has since been disabled
- **THEN** the filter is Everyone
