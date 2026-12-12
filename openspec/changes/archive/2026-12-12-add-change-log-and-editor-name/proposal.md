# Proposal

## Why

The calendar has no sign-in, so nobody can tell who changed an event. Change A already records every add, edit and delete in a change log, but without a person's name. People who share the calendar want to see what changed and who did it, and a free-text "Editing as" name gives them that without adding accounts.

## What Changes

- Add an "Editing as" name picker menu to the desktop shell, with its open and closed states. The name is a label only, never proof of who someone is.
- Remember the chosen name in the browser and send it with every add, edit and delete.
- Validate the name on the server and limit its length.
- Store the name in the change log, so each entry reads "<name> added/edited/removed <event>".
- Add the Recent changes panel on desktop: a real list of log entries, newest first, where every write shows at the top and the list refreshes after each write.
- Show the EditorBadge on events where the design shows it.
- Add the "see what changed" flow (the read-changes board), which lets a person review recent entries.
- Document that the name must never decide any access limit.

## Capabilities

### New Capabilities

- `editor-name`: choosing, remembering, validating and sending the "Editing as" name with each write, and the rule that it is a label and never grants or limits access.
- `recent-changes`: showing the change log as a newest-first list in the Recent changes panel and the read-changes board, with entry wording, EditorBadge display and refresh after writes.

### Modified Capabilities

None. Change A owns the change log table and the API that reads it. This change adds the editor name to it as new behavior of the two capabilities above.

## Impact

- Server: the write routes for events accept an editor name, validate it and pass it into the same transaction that writes the log entry. The log read API returns the name.
- Client: a name picker, a browser-stored name, a Recent changes panel, the read-changes board, and EditorBadge on events.
- Depends on change A (log table, log API), change B (EditorBadge, Switch and other components, design tokens) and change C (event views, form, delete).
- Tests: Vitest with testing-library for the client, and a server test on in-memory SQLite.

Wiki pages:
- added wiki/change-log/overview.md
- added wiki/change-log/design.md
- modified wiki/_Sidebar.md
- modified wiki/Home.md
- modified CLAUDE.md
