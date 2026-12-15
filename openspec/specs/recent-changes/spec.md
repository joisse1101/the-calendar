# recent-changes Specification

## Purpose
Shows visitors what changed in the calendar and who changed it, as a newest-first list built from the change log, so everyone on a registered device can see recent activity.

## Requirements

### Requirement: Log entry wording
The server SHALL store, in the same transaction as each write, a log entry that reads "<name> added <event>", "<name> edited <event>" or "<name> removed <event>".

#### Scenario: Edit logged with name
- **WHEN** "alice" edits the event "Team lunch"
- **THEN** the log gains the entry "alice edited Team lunch"

#### Scenario: Failed write leaves no entry
- **WHEN** a write fails and rolls back
- **THEN** no log entry is stored

### Requirement: Recent changes panel
The desktop shell SHALL show a Recent changes panel with the log as a real list, newest entry first.

#### Scenario: Newest first
- **WHEN** the log holds an older and a newer entry
- **THEN** the newer entry is listed above the older one

#### Scenario: List semantics
- **WHEN** the panel shows entries
- **THEN** they are list items inside one list that assistive tools announce as a list

### Requirement: Log refreshes after writes
The panel SHALL show a new entry at its top after every add, edit and delete, without a page reload.

#### Scenario: Add appears at top
- **WHEN** the visitor adds an event
- **THEN** the entry for that add appears at the top of the panel

### Requirement: Editor badge on events
The client SHALL show the EditorBadge with the last editor's name on the rows of the day view, and SHALL name the last editor in the edit form. It SHALL show no editor badge in the month view, the week view or the phone day list.

#### Scenario: Badge shows last editor
- **WHEN** "bob" was the last to edit an event and the day view lists it
- **THEN** the row shows an EditorBadge with "bob"

#### Scenario: Edit form
- **WHEN** "Bob Smith" was the last to edit an event and a person opens it
- **THEN** the form says "Last changed by Bob"

### Requirement: Log read access
The log read API SHALL return entries newest first with the editor name, the action, the event title and the time.

#### Scenario: Read the log
- **WHEN** a client requests the log after two writes
- **THEN** it receives two entries, the later write first

### Requirement: Change row
Each change SHALL show the editor's badge, then first name, the verb in its change colour, the event title, and below it a short time such as "Just now", "10 min ago" or "Yesterday, 16:42".

#### Scenario: Removal
- **WHEN** "Carol Doe" removed "Old standup" a minute ago
- **THEN** the row reads "Carol removed Old standup" with the time under it

#### Scenario: No changes
- **WHEN** the log is empty
- **THEN** the list says "No changes yet. Add, edit or delete an event and it shows up here."

### Requirement: Wording for part of a series
A change or delete of a series SHALL be logged once, and its entry SHALL end with "(this event, 12 Dec)", "(this and following, 12 Dec)" or "(all events)".

#### Scenario: One event
- **WHEN** "alice" renames one occurrence on 12 December to "Pottery class"
- **THEN** the list reads "alice edited Pottery class (this event, 12 Dec)"

#### Scenario: Deleted series
- **WHEN** all events of a series are deleted
- **THEN** one entry reads "removed" with the title and "(all events)"
