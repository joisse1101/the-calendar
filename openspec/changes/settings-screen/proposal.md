# Proposal

## Why

GitHub issue 13 asks for a Settings screen where a person changes their own name, picks their event colour and turns dark mode on or off. Today the dark mode button and the Admin button sit in every header, a name is fixed on the device, and event colours come from a person's place in a list of four. The server half (twelve stored colours, `PATCH /api/me`) is built in the change `person-colour-and-rename`; this change is the screen that uses it.

## What Changes

- Add a Settings screen with three sections: Profile (the device's name and an editable name field, with an error for an invalid or taken name and a note when saved), Your colour (twelve round bubbles, a colour held by someone else crossed out and not selectable) and Appearance (the dark mode switch).
- Phone: add a Settings tab right of Changes, on a new `/settings` route. A member goes straight to the screen. An admin gets a small menu with "My Account" and "Admin". The "Admin" pill next to the profile name is a plain label.
- Tablet and desktop: the profile control in the header opens Settings as a dialog with a Done button. An admin gets the same "My Account" / "Admin" menu first.
- Remove the dark mode button and the Admin button from the header, and the "This device" strip and its dark switch from the phone.
- Draw events, initials and badges in the person's stored colour: twelve colour tokens in both themes replace the four `--editor-N` tokens; a person with no colour gets a neutral one.
- Send `PATCH /api/me` from the screen and replace the session with the answer, so a new name or colour shows everywhere at once. A `colour_taken` answer redraws the picker from the colours it lists.

## Capabilities

### New Capabilities
- `settings-screen`: the Settings screen, its entry points on phone, tablet and desktop, the admin menu, and the name and colour changes made from it.

### Modified Capabilities
- `theme-toggle`: the only dark mode control is the switch in Settings.
- `responsive-layout`: a Settings tab and route on phone; the Settings dialog on wider screens; the header and strip lose the dark mode and Admin controls.
- `name-management`: the Admin entry moves into the account menu; the name indicator is the profile control; a name's colour is its stored colour.
- `ui-components`: EditorBadge uses the stored colour; the page shell header holds the profile control and no dark mode toggle.
- `event-people`: marks and colours use each person's stored colour, in twelve.
- `design-tokens`: twelve person colour tokens in both themes that pass contrast.

## Impact

- Code: `web/src` only (session, API client, mock server, components, routing, styles, tests). `shared` and `server` are unchanged.
- No new dependencies and no server change.
- Design source: the boards in `.scratch/settings-design/` (desktop, phone, tablet).

Wiki pages:
- new `wiki/settings/overview.md` and `wiki/settings/design.md`
- modified `wiki/responsive-layout/overview.md`, `wiki/device-access/overview.md`, `wiki/ui-design/overview.md`, `wiki/calendar-views/overview.md`, `wiki/Home.md`, `wiki/_Sidebar.md` and `CLAUDE.md` (routing row)
