# Spec Delta

## MODIFIED Requirements

### Requirement: Bottom sheets on phone
At phone width the event form and the admin page's two dialogs SHALL open as bottom sheets. A sheet SHALL close on a close control and on the Escape key, and focus SHALL return to the control that opened it.

#### Scenario: Open the event form
- **WHEN** the person taps an event or the add control on a phone
- **THEN** the form opens as a bottom sheet over the page

#### Scenario: Close a sheet
- **WHEN** the person presses the close control
- **THEN** the sheet closes and focus returns to the opener

### Requirement: Routes
The page SHALL expose a route for the calendar, a route for the change log and a route for the admin page. On a phone the change log route SHALL show the Changes tab; on tablet and desktop it SHALL show the calendar with the Recent changes panel. The admin route SHALL show the admin page to admins only.

#### Scenario: Reload on the Changes route
- **WHEN** the person reloads the change log route on a phone
- **THEN** the Changes tab shows as current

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
Each part of the page SHALL show or hide by width as the Who sees what board says. Everyone SHALL see the same parts at the same width, except the Admin link and the admin page, which only admins see.

#### Scenario: Two visitors, same width
- **WHEN** two members open the page at 390 px
- **THEN** both see the same parts

#### Scenario: Admin and member
- **WHEN** an admin and a member open the page at the same width
- **THEN** they differ only by the Admin link
