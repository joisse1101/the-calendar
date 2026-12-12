# Proposal

## Why

The repository has no code, so none of the calendar screens in issue 1 can be built yet. This change, the first of five, settles the stack, the repo layout, the database and the JSON API, so that the later changes (shell and design, events core, change log, responsive states) build on one agreed base.

## What Changes

- Add a Node server written in TypeScript, with a SQLite file for storage and a React front end built with Vite (the front end is only an empty workspace here).
- Add a repo layout with `server/`, `web/` and `shared/` (types used by both sides), plus npm scripts for dev, build, test and a single test.
- Add the database schema: an `events` table with an integer version, and a `change_log` table.
- Add a JSON API for events (list, read, create, edit, delete) and for reading the change log.
- Refuse a save made with a stale version with HTTP 409, so two people editing one event never overwrite each other silently.
- Add a per-IP request rate limit that answers HTTP 429.
- Write a change-log row in the same database transaction as every event add, edit and delete.
- Add Vitest tests that run on an in-memory SQLite database, never a real file.
- Add wiki pages for the new topic and replace the "Current state" section of `CLAUDE.md` with the real stack and commands.

Out of scope: any screen, design token or component (change B), the event screens (C), the change-log screen (D) and responsive layouts and empty or error states (E). The "Editing as" name is a label stored in the change log. It never limits access.

## Capabilities

### New Capabilities

- `event-storage`: the SQLite schema, the version number on each event and the transactional change log.
- `event-api`: the JSON API for events and the change log, including the stale-version refusal.
- `request-rate-limit`: the per-IP limit on requests to the API.

### Modified Capabilities

None. There are no existing specs.

## Impact

- New code: `server/`, `web/` (skeleton only), `shared/`, root `package.json` workspaces, TypeScript and Vitest config.
- New dependencies, installed only inside the project with npm: Hono, better-sqlite3, React, Vite, Vitest, TypeScript.
- Changed doc: `CLAUDE.md` gets the real stack, commands and architecture.
- Later changes B to E depend on the API contract fixed here.

Wiki pages:
- added wiki/calendar-server/overview.md
- added wiki/calendar-server/reference.md
- added wiki/calendar-server/design.md
- modified wiki/_Sidebar.md
- modified wiki/Home.md
- modified CLAUDE.md
