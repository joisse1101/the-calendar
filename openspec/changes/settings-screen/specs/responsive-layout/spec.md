# Spec Delta

## MODIFIED Requirements

### Requirement: Phone tab bar
At phone width the page SHALL show a tab bar with a Calendar tab, a Changes tab and a Settings tab, in that order. The tab bar SHALL stay in view, and the current tab SHALL be marked.

#### Scenario: Switch to Changes
- **WHEN** the person taps the Changes tab
- **THEN** the change log shows and the Changes tab is marked current

#### Scenario: Switch to Settings
- **WHEN** a member taps the Settings tab
- **THEN** the Settings screen shows and the Settings tab is marked current

### Requirement: Routes
The page SHALL expose a route for the calendar, a route for the change log, a route for settings and a route for the admin page. On a phone the change log route SHALL show the Changes tab and the settings route the Settings screen; on tablet and desktop the change log route SHALL show the calendar with the Recent changes panel and the settings route the calendar. The admin route SHALL show the admin page to admins only.

#### Scenario: Reload on the Changes route
- **WHEN** the person reloads the change log route on a phone
- **THEN** the Changes tab shows as current

#### Scenario: Settings route on a phone
- **WHEN** the person opens the settings route at 390 px
- **THEN** the Settings screen shows

#### Scenario: Settings route on desktop
- **WHEN** the person opens the settings route at 1440 px
- **THEN** the calendar shows

#### Scenario: Change log route on desktop
- **WHEN** the person opens the change log route at 1440 px
- **THEN** the calendar and the Recent changes panel show

#### Scenario: Unknown route
- **WHEN** the person opens a route that does not exist
- **THEN** the calendar shows

#### Scenario: Admin route
- **WHEN** an admin reloads the admin route
- **THEN** the admin page shows

### Requirement: Parts shown by width
Each part of the page SHALL show or hide by width as the Who sees what board says. Everyone SHALL see the same parts at the same width. The admin page, and the "Admin" choice in the account menu, are the only parts admins see and members do not.

#### Scenario: Two visitors, same width
- **WHEN** two members open the page at 390 px
- **THEN** both see the same parts

#### Scenario: Admin and member
- **WHEN** an admin and a member open the page at the same width
- **THEN** they differ only by the account menu, which the admin gets, and the "Admin" label in Settings

### Requirement: Dark mode on every screen
The dark mode switch SHALL be in the Settings screen on a phone and in the Settings dialog on tablet and desktop. No header and no strip SHALL hold a dark mode control.

#### Scenario: Phone Changes tab
- **WHEN** the Changes tab is shown at 390 px
- **THEN** no dark mode control is present
