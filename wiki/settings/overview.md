# Settings

The Settings screen is where a person changes their own name, picks their own event colour and turns dark mode on or off. This page says where to find it on a phone, a tablet and a desktop, what its three sections do and what an admin sees on the way in. The code sits in `web/src/settings/`.

| I want to | Do this |
| --- | --- |
| Open Settings on a phone | Tap the Settings tab, see [Finding Settings](#finding-settings) |
| Open Settings on a tablet or desktop | Use the "This device" control in the header, see [Finding Settings](#finding-settings) |
| Change the name my changes are saved under | Type it in "Your name" and press "Save name", see [Change your name](#change-your-name) |
| Pick the colour of my events | Choose a bubble in "Your colour", see [Pick your colour](#pick-your-colour) |
| Turn dark mode on or off | Use the "Dark mode" switch, see [Dark mode](#dark-mode) |
| Reach the admin page as an admin | Use the "Admin" choice of the menu, see [The admin menu](#the-admin-menu) |
| Understand how it is built | Read the [design](design.md) |

## Finding Settings

On a phone, Settings is the third tab of the tab bar, to the right of Calendar and Changes. It opens a screen of its own at the address `/settings`, so a reload keeps you there.

On a tablet and a desktop the header has a control that shows your badge (your initials in your colour), the words "This device" and your name. Pressing it opens Settings as a dialog on top of the calendar. The dialog has a "Done" button, and Escape also closes it. Focus then goes back to the control. The address `/settings` shows the calendar at these widths, because the dialog opens from the header.

The header and the phone no longer have a dark mode button, an "Admin" button or the "This device" strip. Everything they held is in Settings or in the admin menu.

## The admin menu

A member's device goes straight to Settings. An admin's device first shows a small menu with two choices, "My Account" and "Admin". "My Account" opens Settings, and "Admin" opens the [admin page](../device-access/overview.md#the-admin-page). On a phone the menu opens above the tab bar from the Settings tab, and the tab is marked as current while the Settings screen shows. On a tablet and a desktop it opens under the header control. Escape or a press outside the menu closes it.

The admin page has the same header control on a tablet and a desktop, but there it opens the Settings dialog at once, with no menu, because you are already on the admin page. A phone's admin page has no tab bar and no header control, so it has no way into Settings: go back to the calendar first.

On a phone, the Profile section of an admin's Settings screen shows a small "Admin" label beside the name. It is text only and cannot be pressed.

## The sections

Settings has three sections in this order: Profile, Your colour and Appearance. On a phone each section is a card on the screen, and in the dialog they follow each other under the heading "Settings".

### Change your name

The Profile section shows your badge, "This device" and your name, then a field labelled "Your name" with a "Save name" button. Every change you make from this device is saved under this name. A saved name shows everywhere at once, with no reload: in the header, in the change list, on your events' marks and on the admin page.

The note "Saved. Your changes now show <name>." confirms a save. An empty field gives "Type a name." and sends nothing. A name another person already has gives "Someone else has that name.", and a name the server refuses gives "That name is not valid.". When the server cannot be reached the field keeps what you typed and the message says the name was not saved. Typing in the field clears the message.

### Pick your colour

Your colour is one of twelve round bubbles: blue, purple, coral, lime, pink, teal, amber, green, red, indigo, brown and slate. Your events, your initials and your badge use it. The chosen bubble has a ring and is announced as pressed. Pressing a free bubble saves the colour at once and your events change colour without a reload.

A colour that someone else holds is crossed out and cannot be pressed. A screen reader hears the colour's name and who uses it, so the cross is not the only sign. When two people go for the same colour at nearly the same time, the second one sees "That colour was just taken. Pick another." and the picker crosses it out. Your earlier colour stays chosen.

A person who has never picked a colour has no bubble chosen, and their events, marks and badge show in a neutral grey until they pick one.

### Dark mode

The Appearance section has the "Dark mode" switch. It changes the theme at once and the browser remembers the choice, see [UI design](../ui-design/overview.md#theme-toggle). It is the only dark mode control, so the calendar, the Changes tab and the admin page have none, and all of them use the chosen theme.

## Checked and unchecked

Covered by the tests in `web/src/settings/`, `web/src/components/` and `web/src/routing/`, which run under jsdom (a simulated browser) with a mocked screen width and an in-memory fake of the server.

Unchecked: Settings in a real browser at 390, 768 and 1440 px, and with a real server, since no test runs the page against the real one. Unchecked: the look of the twelve colours in the dark theme on a real screen.
