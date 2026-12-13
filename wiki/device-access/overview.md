# Device access

The calendar opens only on a browser that an admin has registered. There is no sign-in: a browser is known by a cookie the server sets, and each registered device carries one name. This page says what a new, registered or blocked device shows. The code sits in `web/src/session/` and in the server.

| I want to | Do this |
| --- | --- |
| Get a new device onto the calendar | Give its code to the calendar admin, see [A new device](#a-new-device) |
| Know why a device says it can't be used | See [A blocked device](#a-blocked-device) |
| See which name my changes are saved under | Look for "This device" in the header, see [A registered device](#a-registered-device) |
| Move a device to another name | Have the admin remove it, then register it again, see [A removed device](#a-removed-device) |
| Understand how it is built | Read the [design](design.md) |

## A new device

A browser the server does not know shows only the code screen, at any address of the page: "This device isn't registered", a 6-character code such as `K7M-4QX`, and "Waiting for the admin". It shows no calendar, events, change log or menus.

A code registers one device and lasts 10 minutes. The screen then shows a new one by itself, with the note "New code". The screen asks the server again every 5 seconds, so once the admin registers the device it says "Registered as alice. Opening the calendar." (with the device's own name) and opens the calendar without a reload.

Before the first answer arrives the screen shows only the wordmark. When the server cannot be reached then, it offers Retry.

## A registered device

The header shows "This device" and the name, and on a phone a strip below the header says "This device: alice". Nothing on the page changes the name. The event form says "Saving as" with it, and every change is recorded under it. An admin's device also has an "Admin" link.

The device stays registered across visits. A browser keeps one identity for each address the calendar is reached by, so a device that uses two addresses is registered once for each. Clearing the browser's data makes it a new device.

## A blocked device

When an admin disables a name, every device under it shows "This device can't be used" and nothing of the calendar. An open calendar changes over on its next request to the server, such as a save or a move to another period. Enabling the name brings the calendar back within a few seconds, with no new code.

## A removed device

A removed device starts again as a new one: on its next request it shows the code screen with a new code.

## The admin page

Assumed: admins will manage names and devices on a page at `/admin`, which is not built yet. The "Admin" link and the address show the calendar for an admin. A member who opens `/admin` gets the calendar, and the address becomes `/`.

## Checked and unchecked

Checked by the tests in `web/src/session/` and `web/src/components/`, which run under jsdom (a simulated browser) with a fake clock and an in-memory fake of the API. Unchecked: the screens in a real browser against the real server.
