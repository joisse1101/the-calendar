# Settings design

## Current design

This section says how the Settings screen is built and why. For how a person uses it, see the [overview](overview.md). The code sits in `web/src/settings/`.

### The session is replaced from the answer

A save sends `PATCH /api/me` through `updateOwnProfile` in `web/src/api/client.ts`. The server answers with the full registered state, and `SessionProvider` sets its state from that answer through the `update` function of `useSession`. This way a new name or colour shows everywhere at once. Calling `refresh` after a save was passed over because the answer already holds the new state, and a refresh would add a request and a flash of the old name.

A 409 with the code `colour_taken` throws an `ApiError` that carries `takenColours`, the colours the server lists as held. `ColourPicker` crosses those out and keeps the earlier choice marked, so the picker redraws from the server's list and not from a guess. `web/src/api/mockServer.ts` answers `PATCH /api/me` by the same rules, so the tests meet the same refusals as the real server gives. See the [server reference](../calendar-server/reference.md#colours-and-renaming-yourself) for the request.

### Colour is a class and a token

A person's stored colour becomes the class `person-<colour>`, or `person-none` when there is none. The class sets `--pc` from the token `--person-<colour>` in `web/src/styles/tokens.css`, and badges, marks, chips, dots and phone bands all read `--pc`, so one place decides each colour. Inline colours from a script map were passed over because the token file is the only place for colour values, and the contrast tests read it.

`web/src/lib/people.ts` finds the class with `colourClassByName` and `colourClassById`, which look in the session's list of names. A name that is not in the list, such as one in an old log entry, gets the neutral colour. That replaces the older rule that worked a colour out from the name's characters.

The class type in `web/src/lib/eventPeople.ts` is `person-<colour>`, `person-none`, `p-all` (Everyone) or `p-many` (several people). The twelve tokens exist in both themes. The first eight reuse the design system's category values, and red, indigo, brown and slate come from the Settings design. A value that failed the contrast tests was changed and its design value is noted beside it in the token file. `--person-none` is the muted ink, so a person with no colour reads as neutral and not as a colour somebody else could hold.

### The route and the two containers

`Route` in `web/src/routing/useRoute.ts` has `settings` at `/settings`. On a phone the route shows `SettingsScreen`, and at wider widths it shows the calendar, as `/changes` does. A phone's Settings tab is a link, so a reload keeps the screen and the tab behaves like the other two. Keeping the screen as tab state only was passed over for that reason.

`SettingsPanel` holds the three sections, and both containers use it: `SettingsScreen` on a phone and `SettingsDialog` on a tablet and a desktop. The dialog is a native modal `dialog` element with a Done button. It takes focus on its panel and not on the name field, so that no touch keyboard opens over the sections, and it returns focus to its opener when it closes. The section headings are level 2 on the screen and level 3 under the dialog's own heading.

### The profile control and the account menu

`ProfileControl` replaces the old passive "This device" indicator, `DeviceAccount`, in the header. For an admin on the calendar it opens `AccountMenu`, which offers My Account and Admin. For anyone else it opens the dialog at once. The phone has no profile control, so `PageShell` leaves the control out there and the Settings tab leads to the same place.

On the phone an admin's Settings tab is a button that opens the menu above the tab bar and does not navigate. A member's is a link. `SettingsTab` marks itself as current while the route is `/settings`.

The admin page's header holds the profile control too, but it is given no way to open the admin page, so it opens the dialog directly. A menu there would offer "Admin" to a person who is on it already.

### The admin page on a phone has no way to Settings

`AdminPage` hides the profile control on a phone, and the phone admin page has no tab bar, so it has no Settings entry. This is a known gap against GitHub issue 13, left out because the admin page's own layout was not part of this change. Until it is closed, an admin on a phone returns to the calendar to reach Settings. The same page also has no dark mode switch, so it follows the choice made earlier.

### The Admin label on the phone

The Profile section shows an "Admin" tag beside an admin's name on the phone screen only, as plain text and not a link. The way to the admin page is the menu of the Settings tab, so the tag only says what the device is.

### Not by colour alone

The chosen bubble has a ring beyond its fill and `aria-pressed`, and a taken one has a cross line, is disabled and says who holds it in its accessible name. A person who cannot tell the colours apart can still tell which bubble is theirs and which are free.

### The dark mode switch

`useDarkMode` reads the theme the page already set, and its switch applies and saves the other one through `web/src/theme/theme.ts`, as the [UI design overview](../ui-design/overview.md#theme-toggle) says. It is the only dark mode control, which `ThemeToggle` and `ThemeSwitch` used to be.

## Checked and unchecked

Covered by the tests in `web/src/settings/`, `web/src/session/`, `web/src/api/` and `web/src/styles/`, which run under jsdom with the fake server. Unchecked: Settings in a real browser and against the real server.
