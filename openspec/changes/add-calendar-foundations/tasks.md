# Tasks

## 1. Workspace setup

Satisfies: design "Repo layout" and "npm scripts".

- [x] 1.1 Create the root `package.json` with workspaces `shared`, `server` and `web`, a base `tsconfig`, and `.gitignore` entries for `node_modules`, `dist` and `*.db`. Verify `npm install` (local) succeeds and a lockfile exists.
- [x] 1.2 Add dependencies in each workspace (Hono, @hono/node-server, better-sqlite3, zod, tsx, React, Vite, Vitest, TypeScript). Verify `node -e "new (require('better-sqlite3'))(':memory:')"` runs from `server/`; if it fails, report it before going on.
- [x] 1.3 Add the root scripts `dev`, `build` and `test`, and a Vite skeleton in `web/` that builds an empty page. Verify `npm run build` exits 0.

## 2. Shared types and database

Satisfies: event-storage "Event record", "Valid time range", "Version increases on every edit", "Delete needs the current version", "Change-log row per change", "Event change and log row are atomic", "Editor name is a label".

- [x] 2.1 Add zod schemas and types for event input, event, change-log entry and error body in `shared/`. Verify `npm run build` exits 0.
- [x] 2.2 Implement `server/src/db.ts` (open database, apply the schema from the design, track `schema_version`). Verify a test opens `:memory:`, finds both tables and finds the `end >= start` check enforced.
- [x] 2.3 Implement `server/src/events.ts` with create, update, delete, list and get, each writing its change-log row in the same transaction, and the `version = ?` guarded update. Verify tests pass for: version 1 on create, version +1 on edit, stale edit and stale delete refused, log row per action, "removed" row keeps the title, a forced log failure rolls the event back, and any or empty editor name is accepted.

## 3. HTTP API

Satisfies: event-api (all requirements).

- [x] 3.1 Implement `createApp(db, options)` in `server/src/app.ts` with the event routes, the change-log route, zod validation and the error mapping to 400, 404, 409 and 500. Verify tests that call `app.request()` pass for each scenario in the event-api spec, including the 409 body holding the current event and paging of the change log.
- [x] 3.2 Implement `server/src/index.ts` to open the database file named by a `DATABASE_FILE` variable (default `data/calendar.db`, git-ignored) and listen on `PORT` (default 3000). Verify with a test that `index.ts` has no import side effects, and verify `npm run build` exits 0.

## 4. Rate limit

Satisfies: request-rate-limit (all requirements).

- [x] 4.1 Implement the rate-limit middleware (120 requests per 60 seconds per IP, `Retry-After`, injectable clock, trusted-proxy option off by default) and mount it on `/api/*`. Verify tests with a fake clock pass for: 120 allowed, 121st gets 429, `Retry-After` is 1 or more, a second address is unaffected, and the window resets.

## 5. Docs

Satisfies: the proposal's Wiki pages list. Write each page as `wiki/Writing-The-Docs.md` says.

- [ ] 5.1 Docs task: add wiki/calendar-server/overview.md (opens with an `| I want to | Do this |` table; says what the server does and how to run and test it). Verify `python scripts/check_docs.py` passes.
- [ ] 5.2 Docs task: add wiki/calendar-server/reference.md (tables for endpoints, event fields, change-log fields, error codes, rate limit and environment variables). Verify `python scripts/check_docs.py` passes.
- [ ] 5.3 Docs task: add wiki/calendar-server/design.md (opens with `## Current design`: libraries and why, layout, schema, stale-version rule, rate limit). Verify `python scripts/check_docs.py` passes.
- [ ] 5.4 Docs task: modify wiki/_Sidebar.md to list the three new pages, modify wiki/Home.md to link them (overview under Using, reference and design under Contributing), and modify CLAUDE.md to add a routing-table row for `wiki/calendar-server/` and replace "Current state" with the real stack, the run, build, test and single-test commands, and the architecture (where events are stored and how reads and writes reach the store). Keep the Open design points section but update it to say last-write-wins is not used and the rate limit exists. Verify `python scripts/check_docs.py` passes.

## 6. Integration check

- [ ] 6.1 Run `npm run build` and `npm test` from a clean install (`npm ci`). Verify both exit 0 and that no test created a `.db` file.
