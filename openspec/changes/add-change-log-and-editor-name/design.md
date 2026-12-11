# Design

## Context

See proposal.md for why. Change A creates the Node and SQLite server, the `change_log` table written in the same transaction as each event write, and the API that reads the log. Change B supplies EditorBadge, Switch and the design tokens. Change C supplies the event views, form and delete. A's `change_log` table already has an `editor` column, so this change adds no column.

## Goals / Non-Goals

**Goals:**
- Carry one name from the browser to the log entry on every write.
- Keep the log and the event in one transaction, so they never disagree.

**Non-Goals:**
- No sign-in, no proof of identity, no per-name permissions.
- No mobile layout of the panel or the name picker (change E).
- No log editing, deleting or paging beyond a fixed recent limit.

## Decisions

### The name travels in the request body

The client sends the name as the `editor` field in the JSON body on add, edit and delete, as change A's API defines, and the server reads it in one place before the route logic. The alternative, a header, would add a second way to send the name beside A's contract.

### The server validates and the client only helps

The server trims the name, then rejects empty names and names over 60 characters with 400. The client applies the same limit in the picker for fast feedback, but the server is the rule because anyone can send a request without the client. A missing `editor` field becomes "Someone" so old callers keep working.

### Log text is built when reading, from stored parts

The log stores editor, action (added, edited, removed) and event title, and the client builds "<name> added <event>". Storing parts avoids rewording old entries if the sentence changes. The alternative, storing the full sentence, is simpler but locks wording into data. The title is copied at write time, so a removed event still reads correctly.

### The name is a label, never a rule

No route, query or check reads the name for access. A test edits as one name an event added by another and expects success. This is stated in the wiki so later changes do not start depending on it. Names are rendered as text, never as markup, so a name cannot inject HTML.

### Browser storage and refresh

The name is kept in `localStorage` under one key, with a fallback to memory when storage is blocked. After each write succeeds, the client re-fetches the log and replaces the panel list, so the server stays the one source of order. The alternative, adding the entry locally, can drift from the server. The last editor shown by EditorBadge comes from the newest log entry of each event.

### The panel is a real list

The panel renders `ul` with `li` per entry, newest first, as the API returns it. The read-changes board reuses the same list component with a larger limit, so there is one place to fix ordering.

## Risks / Trade-offs

- [Anyone can type any name, so entries can be misleading] → The wiki and the picker say the name is a label only.
- [Re-fetching after each write costs one extra request] → Acceptable at this size, and the log is limited to recent entries.
- [Change A's final log shape may differ from the assumption] → The first task reads A's code and adapts before adding anything.
- [Abusive or very long names] → The 60 character limit and text-only rendering. Rate limiting stays an open point for the project, not this change.
