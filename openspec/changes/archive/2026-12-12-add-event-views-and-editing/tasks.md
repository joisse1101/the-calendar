# Tasks

## 1. Data layer and mock server

- [x] 1.1 Add an API client that throws a typed error with the HTTP status, and verify its unit test covers 200, 409, 429 and a network failure.
- [x] 1.2 Add the events hook (range fetch, loading, error, reload) and verify its test shows loading, success, failure and reload.
- [x] 1.3 Add the pure group-events-by-local-day function and verify its test covers an empty list, several events on one day and an event near midnight.
- [x] 1.4 Add the in-memory mock server (store, version check, 409, 429, forced failure, forced stall) and verify its own test checks that a stale version gets 409.
- [x] 1.5 Add the default editor name function and verify the test shows it is used on a write.

## 2. Views

- [x] 2.1 Build the month view as an ARIA grid with arrow-key movement and EventChip events, and verify the testing-library test finds the grid roles, the chips on their days and focus moving with the arrow keys.
- [x] 2.2 Build the week view as one list per day and verify the test finds list and list item roles with events in time order.
- [x] 2.3 Build the day view as a list with the empty-day state and an add-event action, and verify the test covers a day with events and a day without.
- [x] 2.4 Wire the ViewSelector, previous, next and today controls, and the loading and retry display, and verify the test covers switching month to day on a chosen date and a failed fetch with retry.

## 3. Event form

- [x] 3.1 Build the form for new and edit with the A schema fields and validation (required fields, end not before start), and verify the test shows no request on invalid input and a message beside the field.
- [x] 3.2 Connect create and edit saves with the version number and the editor name, and verify the test shows the new event in the view after create and updated values after edit.
- [x] 3.3 Handle 409, 429 and other failures by keeping the form input and showing a message, and verify the test drives each status from the mock server.

## 4. Event deletion

- [x] 4.1 Add delete through the ConfirmDialog with cancel and confirm, and verify the test shows no request on cancel and the event removed on success.
- [x] 4.2 Add the waiting state (actions disabled, no double submit) and verify the test with a stalled mock request.
- [x] 4.3 Add the failed state with retry and the 409 message, and verify the test covers a server error then a successful retry, and a 409 that leaves the event in place.

## 5. Docs

- [x] 5.1 Docs task: add `wiki/calendar-views/overview.md` (starts with the `| I want to | Do this |` table, written as `wiki/Writing-The-Docs.md` says) covering the three views, the form and delete from a user's side. Verify: run `python scripts/check_docs.py` and see it pass.
- [x] 5.2 Docs task: add `wiki/calendar-views/design.md` (opens with `## Current design`) covering the shared events hook, the grid and list choices, status handling and the placeholder editor name. Verify: run `python scripts/check_docs.py` and see it pass.
- [x] 5.3 Docs task: modify `wiki/_Sidebar.md` to list both new pages, modify `wiki/Home.md` to link the `calendar-views` folder, and modify `CLAUDE.md` to add its row to the routing table. Verify: run `python scripts/check_docs.py` and see it pass.

## 6. Final test

- [x] 6.1 Run the whole Vitest suite and the project's type-check and lint commands, and verify every command exits with code 0.
