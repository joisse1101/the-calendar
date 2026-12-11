# Tasks

## 1. Server: editor name in the change log

- [ ] 1.1 Read change A's log table and write path and confirm the `editor` column and the `editor` body field exist. Add nothing if they do. Verify with a server test on in-memory SQLite that a write stores the name in `change_log.editor`. (specs: Log entry wording)
- [ ] 1.2 Add a name check that reads the `editor` body field (A's rule), trims it, defaults to "Someone", and answers 400 for an empty or over 60 character name. Verify with server tests for valid, padded, empty and 61 character names. (specs: Name validation)
- [ ] 1.3 Pass the name into the event add, edit and delete transactions so the log entry stores editor, action and title. Verify with a server test that each write adds one entry and that a failed write adds none. (specs: Log entry wording)
- [ ] 1.4 Return editor, action, title and time from the log read API, newest first. Verify with a server test that two writes come back later first. Add a test that one name edits an event added by another name and succeeds. (specs: Log read access, Name never limits access)

## 2. Client: the Editing as name

- [ ] 2.1 Add a name store that keeps the name in `localStorage`, falls back to memory when storage is blocked, and applies the 60 character limit. Verify with Vitest that a reload keeps the name. (specs: Name is remembered in the browser)
- [ ] 2.2 Build the "Editing as" picker with closed and open menu states using change B components, and text saying the name is a label only. Verify with testing-library tests that open, pick, dismiss and over-long entry behave as the specs say. (specs: Editing as name picker)
- [ ] 2.3 Send the name as the `editor` body field on every add, edit and delete from change C's code. Verify with a Vitest test on a stubbed fetch for all three writes and for the fallback name. (specs: Name is sent with every write)

## 3. Client: Recent changes and EditorBadge

- [ ] 3.1 Build the Recent changes panel as a `ul` with one `li` per entry, newest first, with names rendered as text. Verify with testing-library that the list role, order and wording appear. (specs: Recent changes panel, Log entry wording)
- [ ] 3.2 Re-fetch the log after each successful write and replace the list. Verify with a test that an add shows its entry at the top without reload. (specs: Log refreshes after writes)
- [ ] 3.3 Show EditorBadge with the last editor on events where the design shows it. Verify with a test that the badge shows the newest editor's name. (specs: Editor badge on events)
- [ ] 3.4 Build the read-changes board, opened from the panel, reusing the list with a larger limit, with a way back to the calendar. Verify with a test that opens the board, lists entries and returns. (specs: See what changed flow)

## 4. Docs

- [ ] 4.1 Docs task: add wiki/change-log/overview.md (kind: overview, with the `| I want to | Do this |` table, covering the picker, Recent changes and the see-what-changed flow, and saying the name is a label and never an access limit). Verify: python scripts/check_docs.py
- [ ] 4.2 Docs task: add wiki/change-log/design.md (kind: design, with a `## Current design` section covering the body field, validation, stored log parts, refresh and list). Verify: python scripts/check_docs.py
- [ ] 4.3 Docs task: modify wiki/_Sidebar.md to list both new pages, modify wiki/Home.md to link them under the right audience headings, and modify CLAUDE.md to add the change-log row to the routing table. Verify: python scripts/check_docs.py

## 5. Final check

- [ ] 5.1 Run the whole test suite (Vitest client tests and the server tests on in-memory SQLite) and verify every command exits with code 0.
