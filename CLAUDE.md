# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project goal

A simple shared calendar where everybody on it can read and write. Only a browser that an admin has registered to a name can reach it, and nobody types a password (GitHub issue 4). Every registered device can view and change every event, and admins also manage names and devices.

## Current state

An npm workspaces monorepo in TypeScript with three packages: `shared/` (types and zod schemas used by both sides), `server/` (Hono API on better-sqlite3) and `web/` (React and Vite). The web page has month, week and day views, the event form with delete and the repeat fields (an event can repeat, and a change or delete of one date of a series applies to this event, this and following or all events), the code screen, the blocked screen, the Settings screen (own name, own colour and dark mode), the name of the device, the change log and the admin page, phone, tablet and desktop layouts, and empty, offline and edit-clash states. Tests use Vitest. For a Raspberry Pi, the server can serve the built page itself (`WEB_DIR`), a `Dockerfile` packs both into one image, `deploy/pi/` holds the setup files and `.github/workflows/release.yml` checks each pull request and publishes on a release; the pull-request check has run on GitHub, while publishing and the Pi steps have not been run yet.

Commands, all from the repo root:

- `npm run dev` starts the server (port 3000) and the Vite dev server, which proxies `/api` to it.
- `npm run build` type-checks and builds `shared`, `server` and `web`.
- `npm test` runs Vitest once over all packages.
- `npm test -- server/src/events.test.ts -t "stale"` runs one test file and only the tests whose name matches.

Architecture: events live in one SQLite file, `DATABASE_FILE` (default `data/calendar.db`). <!-- docs-check: ignore --> A client calls the JSON API under `/api`. A route in `server/src/app.ts` validates the body with a zod schema from `shared/`, then calls a function in `server/src/events.ts`, which reads or writes the database in one transaction. Every add, edit or delete writes its change-log row in that same transaction. `createApp(db, options)` takes the database as an argument, so tests use an in-memory one.

## Open design points

Two people editing the same event at once is handled without last write wins: each edit and delete must name the event's `version`, and a stale one gets 409 with the current event. Abuse is limited by a per-IP rate limit of 120 requests per 60 seconds on `/api/*`. A repeating event is one series row with its rule, and every occurrence shows the series' one `version`, so any edit of the series clashes with another. An edit or delete of a series names a scope (one, this and following, or all) and the occurrence's date, and the server splits, thins or removes the series from that (shared `planUpdate` and `planDelete`). A date removed from a series is kept as a removed date, and a series keeps the time zone it was made in, so a browser in another zone does not move its weekdays. The range of `GET /api/events` is at most 100 days, because a series is expanded over it. Unsettled: the rate limit is in memory, so it resets on restart and assumes one server process.

<!-- jois-init:docs begin -->
## Where the docs are

- The docs live in `wiki/` as nested pages. They are the source of truth.
- The GitHub wiki is a one-way copy. Never edit it; the next publish overwrites it.
- Read the page for your topic before you change the code it describes. Update it in the same change.
- Run `python scripts/check_docs.py` after any docs or path change.
- Add one row per topic folder as `wiki/` grows.
<!-- jois-init:docs end -->

| If you work on | Read first |
| --- | --- |
| Anything (start here) | [Home](wiki/Home.md) |
| Phone, tablet or desktop layout, routes, tab bar, sheets, tap size | [Responsive layout](wiki/responsive-layout/overview.md) |
| Device registration, the code or blocked screen, the session, the name on a device or the admin page | [Device access overview](wiki/device-access/overview.md), [design](wiki/device-access/design.md) |
| The editor name, the change log or the Recent changes panel | [Change log overview](wiki/change-log/overview.md), [Change log design](wiki/change-log/design.md) |
| The month, week and day views, the event form or delete | [Calendar views overview](wiki/calendar-views/overview.md), [design](wiki/calendar-views/design.md) |
| Settings screen, name, colour and dark mode | [Settings overview](wiki/settings/overview.md), [design](wiki/settings/design.md) |
| Design tokens, themes or the web components | [UI design overview](wiki/ui-design/overview.md) |
| The server: API, database, rate limit | [Overview](wiki/calendar-server/overview.md), [Reference](wiki/calendar-server/reference.md), [Design](wiki/calendar-server/design.md) |
| The Raspberry Pi: the image, `deploy/pi/`, the release workflow, installing, updating or backups | [Deployment overview](wiki/deployment/overview.md), [design](wiki/deployment/design.md) |
