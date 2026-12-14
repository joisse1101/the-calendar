# Proposal

## Why

The change log and the admin log copy names and device labels as text, so one fact is stored in several places. Each name and each device label should be stored once, and the logs should refer to it by id.

## What Changes

- A change-log row refers to the editor's name by id instead of holding the name as text.
- An admin-log row refers to who acted and to the name or device acted on by id instead of holding text.
- Removing a device marks it as removed and keeps its row, so log entries can still name it. A removed device stays off the admin page and can never get back in.
- At startup the server upgrades an existing database and keeps every log entry. Names found only in the change log are added as disabled names, and devices removed earlier are recreated as removed devices.
- The upgrade stops, undoes itself and lists every row it cannot convert. A new wiki page says how to fix the rows.
- **BREAKING**: a release from before this change cannot use an upgraded database. Going back needs the backup made before the update.

The API and the web page stay as they are: the server looks the names up when it reads the logs.

### Out of scope

Renaming or deleting a name, renaming a device, recording which device made an event change, and changing the event record. The event title in a change-log row stays as text, because it records the title at that time.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `event-storage`: how a change-log row holds the editor, and what the upgrade keeps, adds and refuses.
- `admin-log`: entries refer to names and devices, and entries from before the change are kept.
- `name-management`: a removed device is kept but never listed or let back in.

## Impact

- `server/`: a third schema step written partly in code, and changes to the queries in `db.ts`, `events.ts`, `names.ts`, `devices.ts` and `app.ts` and their tests.
- `shared/` and `web/`: no change.
- Deployed Pi: back up before the update. The calendar does not start if the upgrade finds a row it cannot convert.
- No new dependency.

Wiki pages:

- added wiki/deployment/fixing-a-stopped-upgrade.md
- modified wiki/deployment/overview.md
- modified wiki/deployment/adding-an-admin.md
- modified wiki/deployment/design.md
- modified wiki/calendar-server/design.md
- modified wiki/calendar-server/reference.md
- modified wiki/change-log/design.md
- modified wiki/device-access/design.md
- modified wiki/Home.md
- modified wiki/_Sidebar.md
