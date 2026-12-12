# recent-changes Specification

## Purpose
Shows visitors what changed in the calendar and who changed it, as a newest-first list built from the change log, so everyone can see recent activity without sign-in.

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
The client SHALL show the EditorBadge with the last editor's name on events where the design shows it.

#### Scenario: Badge shows last editor
- **WHEN** "bob" was the last to edit an event
- **THEN** the event shows an EditorBadge with "bob"

### Requirement: See what changed flow
The client SHALL offer a read-changes board, opened from the panel, that lists recent entries and lets the visitor return to the calendar.

#### Scenario: Open and return
- **WHEN** the visitor opens the board and then chooses to go back
- **THEN** the board lists recent entries and then the calendar shows again

### Requirement: Log read access
The log read API SHALL return entries newest first with the editor name, the action, the event title and the time.

#### Scenario: Read the log
- **WHEN** a client requests the log after two writes
- **THEN** it receives two entries, the later write first
