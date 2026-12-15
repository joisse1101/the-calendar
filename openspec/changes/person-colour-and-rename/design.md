# Design

## Context

Names live in the `names` table; devices point at a name by id; both logs refer to names by id (PR 9). Only admin routes change names. The session answer lists names as `{ id, name, isDisabled }`. See proposal.md for why.

## Goals / Non-Goals

**Goals:**
- Store a unique colour per name and let a person set it and their own name.
- Keep the API additive and documented for the later Settings screen.

**Non-Goals:**
- Any web change, colour names in a UI, or letting an admin set another person's colour.
- Changing how events are drawn.

## Decisions

**Colour ids live in `shared/`.** `COLOUR_IDS` (the twelve, in default order) and `colourSchema` (a zod enum) are exported from `shared/src/index.ts`, so the server validates and the UI picks from one list.

**Colour is nullable, stored in `names.colour`.** Twelve unique colours cannot cover a thirteenth name, and the issue asks for a unique constraint. So a name past the twelfth, or added when all are held, has `colour: null` (the UI draws a neutral default) and can pick a free one later. Alternative: cycling past twelve as the issue suggests for the migration. Rejected: it would give two names one colour and break the unique constraint. Migration step 7: a function step adds the column with a CHECK on the twelve ids, fills it by id order, then creates `CREATE UNIQUE INDEX names_colour ON names (colour)`. SQLite allows many NULLs in a unique index. (`ALTER TABLE ADD COLUMN` cannot add UNIQUE directly, hence the index.)

**One new route, `PATCH /api/me`.** It sits outside `/api/admin`, so any registered, enabled device passes. Body: `{ name?, colour? }`, at least one. It always acts on the calling device's own `nameId`, so there is no id to forge. It answers 200 with the device's new state in the same shape as the `registered` session (`status`, `nameId`, `name`, `isAdmin`, `names`), so the client replaces its session in one step. Alternative: return only the name. Rejected: the client also needs the refreshed names list and colours.

**Name rules are shared.** The body uses the same trimmed 1 to 60 character rule as `nameInputSchema` (a shared `nameTextSchema` both use). Duplicate check is case-insensitive and ignores the person's own row, so "alice" to "Alice" works. A rename and a colour in one request are one transaction: if either fails, neither is stored.

**Colour clash is 409 `colour_taken` with `takenColours`.** The check runs inside the transaction before the write (the database is synchronous, so no race), and the unique index is the backstop. The body is `{ "error": { "code": "colour_taken", "message": ... }, "takenColours": ["blue", ...] }`, the colours held by other names, built the way `version_conflict` adds `current`. New error code `colour_taken` is added to `errorCodeSchema`.

**New names get the first free colour** in `COLOUR_IDS` order, inside the `addName` transaction. `registerTestDevice` in tests inserts names with no colour; that is allowed.

**Rename log: new action `name_renamed`, with `old_name` and `new_name` text columns.** Names are referred to by id, but a rename changes the very thing the id points at, so joining would show only the newest name. The entry keeps `target_name_id` (who was renamed), plus `old_name` and `new_name` as text, required for this action and null for the others. Migration step 8 rebuilds `admin_log` (a CHECK cannot be altered in SQLite) with the new action in the list and the new columns, copying rows. `listAdminLog` words the target as `old_name || ' to ' || new_name`. The log schema gains the action `name_renamed`; the entry shape is unchanged. The actor is the person themself, so the admin-log spec text "admin actions" now also covers a member's rename. A rename to the exact same name writes nothing, like the other no-change cases.

**Colour changes are not logged.** The issue asks only for rename in the log; a colour is cosmetic and low in value. Revisit if asked.

**Where the colour is exposed:** `sessionNameSchema` and `adminNameSchema` gain `colour: colourSchema.nullable()`. Additive fields only.

## Risks / Trade-offs

- A name without a colour (past twelve people) → the UI must handle `null`; documented in the reference page.
- Two people picking the same colour at once → the second gets 409 with a fresh `takenColours` so the UI can refresh.
- Table rebuild of `admin_log` → no other table references it; row count is checked by a test.

## Migration Plan

Two appended steps run on start-up, each in its own transaction with its version number. No rollback step: the old code ignores the extra column and index but would reject the new action, so roll back with a database backup (the Pi backup steps in the deployment pages).
