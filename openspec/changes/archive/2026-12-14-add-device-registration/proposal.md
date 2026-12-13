# Proposal

## Why

Anyone who opens the link can read and change every event under any name they pick. The calendar's owner needs to control which devices get in and to know which name made each change, without people signing in each time (GitHub issue 4).

## What Changes

- A browser keeps a device identity. There is no sign-in, and clearing browser data makes it a new device.
- **BREAKING**: an unregistered or blocked device gets a code screen, and every other API request from it is refused. After the upgrade every device starts unregistered.
- A device is registered with a 6-character code that works once and is replaced every 10 minutes.
- A new admin page adds names, disables and enables them, gives and removes the admin right, registers and removes devices, and lists every admin action.
- The "Editing as" picker is replaced by a fixed indicator of the device's name. Only admin devices see the Admin link.
- **BREAKING**: the server takes the editor name from the registered device. An `editor` field in an event request is ignored.
- The first admin is added by hand with SQL run on the database, following a new wiki page.

### Differences from the issue

The issue says the first admin device is approved "with a command run on the server". No command is built, and documented SQL replaces it, so changes made that way are not in the admin log.

The Pi answers on `calendar.local` and `calendar.home.arpa`. A browser keeps a separate identity for each, so a device that uses both is registered once per address.

The issue mentions a table for codes. A waiting code is stored on its device row instead, so that the first admin can be added with two short statements.

### Differences between the design files

`device-states.html` shows a "Registered as ... Opening the calendar." banner and a "New code" note that the two code screen files lack, and both are built. Its disabled message is shorter than the one on the code screen files, so the code screen wording is used.

The admin page files have no dark mode control, so none is added there or on the code screen. Both follow the theme already chosen.

### Out of scope

Sign-in, passwords, HTTPS, renaming or deleting a name, per-event permissions, live push of changes to open pages, and linking a device's identity across the two addresses.

## Capabilities

### New Capabilities

- `device-access`: device identity, security codes, registration, the code screen and what a device may reach.
- `name-management`: names, admin rights, the devices under each name and the admin page.
- `admin-log`: the record of admin actions and how it is shown.

### Modified Capabilities

- `editor-name`: removed. The name is no longer chosen by the visitor.
- `event-api`: every endpoint needs a registered device, and writes no longer take an editor.
- `event-storage`: the editor name on a change-log row comes from the device.
- `event-editing`: a save no longer sends an editor name.
- `responsive-layout`: the admin route, parts that differ by admin right, and no name picker sheet.
- `ui-components`: the page shell shows the device's name in place of the "Editing as" control.
- `theme-toggle`: the toggle is on the calendar screens, not on the admin page or the code screen.

## Impact

- `shared/`: schemas for device sessions, names, devices and admin log entries; `editor` leaves the event request schemas; new error codes.
- `server/`: a second migration step, new modules for devices and names, a device check on `/api/*` and new routes.
- `web/`: a code screen, an admin page, an `/admin` route and a fixed name indicator; the picker and the stored name are removed.
- `scripts/smoke_pi.sh` and `.github/workflows/release.yml`: the start-up check must register a device before it calls the API.
- Deployed Pi: everyone is locked out after the update until the first admin is added by hand.
- No new runtime dependency. The Pi and the release runner need the `sqlite3` command line tool.

Wiki pages:

- added wiki/device-access/overview.md
- added wiki/device-access/design.md
- added wiki/deployment/adding-an-admin.md
- modified wiki/calendar-server/overview.md
- modified wiki/calendar-server/reference.md
- modified wiki/calendar-server/design.md
- modified wiki/calendar-views/overview.md
- modified wiki/calendar-views/design.md
- modified wiki/change-log/overview.md
- modified wiki/change-log/design.md
- modified wiki/responsive-layout/overview.md
- modified wiki/responsive-layout/design.md
- modified wiki/ui-design/overview.md
- modified wiki/deployment/overview.md
- modified wiki/deployment/design.md
- modified wiki/Home.md
- modified wiki/_Sidebar.md
- modified CLAUDE.md
