# Device access

The calendar opens only on a browser that an admin has registered. Nobody types a password: a browser is known by a cookie the server sets, and each registered device carries one name. This page says what a new, registered or blocked device shows, and how an admin manages names and devices. The code sits in `web/src/session/`, `web/src/admin/` and in the server.

| I want to | Do this |
| --- | --- |
| Get a new device onto the calendar | Give its code to the calendar admin, see [A new device](#a-new-device) |
| Register a device, add a name or block one | Open the admin page on an admin's device, see [The admin page](#the-admin-page) |
| Add the first admin, or get back in when no admin can | Follow [Adding an admin](../deployment/adding-an-admin.md) on the server |
| Know why registering says "Too many tries" | See [Too many wrong codes](#too-many-wrong-codes) |
| Know why a device says it can't be used | See [A blocked device](#a-blocked-device) |
| See which name my changes are saved under | Look for "This device" in the header, or open Settings, see [A registered device](#a-registered-device) |
| Change my own name or colour | Open Settings, see [Settings](../settings/overview.md) |
| Move a device to another name | Have the admin remove it, then register it again, see [A removed device](#a-removed-device) |
| Understand how it is built | Read the [design](design.md) |

## A new device

A browser the server does not know shows only the code screen, at any address of the page: "This device isn't registered", a 6-character code such as `K7M-4QX`, and "Waiting for the admin". It shows no calendar, events, change log or menus. On a new installation there is no admin to give the code to, so the first one is [added on the server](../deployment/adding-an-admin.md).

A code registers one device and lasts 10 minutes. The screen then shows a new one by itself, with the note "New code". The screen asks the server again every 5 seconds, so once the admin registers the device it says "Registered as alice. Opening the calendar." (with the device's own name) and opens the calendar without a reload.

Before the first answer arrives the screen shows only the wordmark. When the server cannot be reached then, it offers Retry.

## A registered device

On a tablet and a desktop the header shows the profile control: the badge, "This device" and the name. On a phone the Profile section of the Settings screen shows them, and there is no strip under the header. The control opens Settings, where the person can change their own name and colour, see [Settings](../settings/overview.md). The event form says "Saving as" with the name, and every change is recorded under it. An admin's device gets a menu from the control (the Settings tab on a phone) with "My Account" and "Admin".

The device stays registered across visits. A browser keeps one identity for each address the calendar is reached by, so a device that uses two addresses is registered once for each. Clearing the browser's data makes it a new device.

## A blocked device

When an admin disables a name, every device under it shows "This device can't be used" and nothing of the calendar. An open calendar changes over on its next request to the server, such as a save or a move to another period. Enabling the name brings the calendar back within a few seconds, with no new code.

## A removed device

A removed device starts again as a new one: on its next request it shows the code screen with a new code.

## The admin page

An admin's device has an "Admin" choice in the menu of the profile control, or of the Settings tab on a phone, that opens the page at `/admin`. Only admins see the menu and the page. A member who opens `/admin` gets the calendar, and the address becomes `/`. The page links back to the calendar and uses the chosen light or dark theme, without a control to change it.

The page shows every name in the order added, with its devices and when each was last seen, and a log of what admins did, newest first. On a desktop the two action buttons and the log sit beside the names. On a tablet and a phone they are the Names, Actions and Log tabs, and the page opens on Names.

### Register a device

1. Open the calendar on the new device and read the code it shows.
2. On the admin's device, press "Register a device".
3. Type the code, in either case and with or without the hyphen.
4. Type a name for the device, such as "Kitchen tablet".
5. Pick who it is registered to, and press "Register device".

The page then says, for example, "Kitchen tablet is registered to bob.", and the new device opens the calendar within a few seconds.

### Names and devices

"Add new name" adds a name of 1 to 60 characters, with or without the admin right, that no other name has in any case. The "Admin" switch on a name gives or takes that right, and "Disable" blocks every device under the name after a question. "Enable" brings them back without a new code. "Remove" on a device sends it back to the code screen after a question. Names are never deleted.

A person does not need an admin to rename themselves or pick their own colour: any registered device can send `PATCH /api/me` for its own name, which the server logs as a rename with the old and new name. The Settings screen does this, see [Settings](../settings/overview.md), and the [server reference](../calendar-server/reference.md#colours-and-renaming-yourself) describes the request.

An admin's own name is tagged "You". It has no Disable button and its switch cannot be moved, so an admin cannot lock themself out by name; another admin sets that access. An admin can remove their own devices, and the question then says that another admin will be needed if the device is in use.

### Too many wrong codes

After 10 wrong codes from one admin device, the dialog says "Too many tries. Try again in 7 minutes." with the minutes left. The block lifts 10 minutes after the first of those wrong codes. Restarting the calendar also clears it, and is the only way to clear it early. Another admin device can still register in the meantime.

## Checked and unchecked

Checked by the tests in `web/src/session/`, `web/src/components/` and `web/src/admin/`, which run under jsdom (a simulated browser) with a fake clock and an in-memory fake of the API. Unchecked: the screens in a real browser against the real server, and the admin page compared by eye with its design.
