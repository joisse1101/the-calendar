# Home

Welcome. This wiki holds the docs for this project, one page per topic.

## Using

<!-- Pages for people who use the project: overview and guide pages. -->

- [Calendar server overview](calendar-server/overview.md): what the server does and how to run and test it
- [Device access overview](device-access/overview.md): the code screen, registered and blocked devices and the name on a device
- [Settings overview](settings/overview.md): where to find Settings, changing your name and colour, the admin menu and dark mode
- [UI design overview](ui-design/overview.md): the components, the theme switch, the design system tokens and how to change one
- [Calendar views overview](calendar-views/overview.md): the month, week and day views, and adding, editing and deleting events
- [Change log overview](change-log/overview.md): the name changes are saved under, the Recent changes panel and seeing what changed
- [Responsive layout overview](responsive-layout/overview.md): the phone, tablet and desktop widths, the two routes and what shows where
- [Deployment on a Raspberry Pi](deployment/overview.md): installing, updating, backing up and reaching the calendar on the Pi
- [Adding an admin](deployment/adding-an-admin.md): the first admin, promoting a name and getting back in after a lockout
- [Fixing a stopped upgrade](deployment/fixing-a-stopped-upgrade.md): when the calendar does not start after an update, because a row cannot be converted

## Contributing

- [Calendar server reference](calendar-server/reference.md): endpoints, fields, error codes, rate limit and environment variables
- [Calendar server design](calendar-server/design.md): libraries, layout, schema, stale-version rule and rate limit, with the reasons
- [Settings design](settings/design.md): replacing the session from the answer, colour as a class and token, the route, dialog and screen, and the phone admin gap, with the reasons
- [UI design](ui-design/design.md): token naming, theme approach, contrast rule and tap size, with the reasons
- [Calendar views design](calendar-views/design.md): the shared events hook, grid and list choices, status handling and the editor name source, with the reasons
- [Change log design](change-log/design.md): where the editor name comes from, stored log parts, refresh and list, with the reasons
- [Device access design](device-access/design.md): the session provider, when the page asks for the device's state and badge colours, with the reasons
- [Responsive layout design](responsive-layout/design.md): breakpoints, the visibility table, the sheet, tap size and contrast, with the reasons
- [Deployment design](deployment/design.md): the image, the release workflow, the start-up check, the services and names on the Pi, with the reasons
- [Writing the docs](Writing-The-Docs.md): page kinds, audience, readability rules, glossary and certainty labels

<!-- Edited by hand: this page belongs to the repo. Link each page you add here, in the section of its audience, and list it in _Sidebar.md in reading order. -->
