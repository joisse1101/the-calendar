# responsive-layout Specification

## Purpose
Defines how the one calendar page adapts to desktop, tablet and phone widths, which parts show at each width, and the touch and contrast rules. It keeps the data and markup the same at every width.

## Requirements

### Requirement: One markup and one data set at every width
The page SHALL render the same markup and read the same data at desktop, tablet and phone widths. Width SHALL change only presentation, through CSS and a viewport check.

#### Scenario: Same events at two widths
- **WHEN** the same calendar is shown at 1280 px and at 390 px
- **THEN** every event visible in the month at 1280 px is reachable at 390 px, and no extra request is made because of the width

### Requirement: Tablet layout
At a width of 768 px the page SHALL keep the desktop structure, and month cells SHALL NOT show the per-event editor badge.

#### Scenario: Month cell at 768 px
- **WHEN** the month view is shown at 768 px
- **THEN** each event in a cell shows its title and time but no editor badge

#### Scenario: Month cell at desktop width
- **WHEN** the month view is shown at 1280 px
- **THEN** each event in a cell still shows its editor badge

### Requirement: Phone calendar view
At phone width (390 x 844 px) the Calendar tab SHALL show a Month or Week choice, a day grid with a dot per event, the legend, the selected day's events with their editor badges, and an "Add event on <day>" button above the tab bar.

#### Scenario: Pick a day on the strip
- **WHEN** the person taps a day
- **THEN** the day list shows that day's events in time order and the add button names that day

#### Scenario: Day without events
- **WHEN** the selected day has no events
- **THEN** the day list says "Nothing planned for this day." and the footer button is the add control

### Requirement: Phone tab bar
At phone width the page SHALL show a tab bar with a Calendar tab and a Changes tab. The tab bar SHALL stay in view, and the current tab SHALL be marked.

#### Scenario: Switch to Changes
- **WHEN** the person taps the Changes tab
- **THEN** the change log shows and the Changes tab is marked current

### Requirement: Bottom sheets on phone
At phone width the event form and the admin page's two dialogs SHALL open as bottom sheets. A sheet SHALL close on a close control and on the Escape key, and focus SHALL return to the control that opened it.

#### Scenario: Open the event form
- **WHEN** the person taps an event or the add control on a phone
- **THEN** the form opens as a bottom sheet over the page

#### Scenario: Close a sheet
- **WHEN** the person presses the close control
- **THEN** the sheet closes and focus returns to the opener

### Requirement: Legend visible
The colour legend SHALL be visible at every width, including phone.

#### Scenario: Legend on phone
- **WHEN** the Calendar tab is shown at 390 px
- **THEN** the legend is visible without opening a menu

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

### Requirement: Touch targets
On a touch screen every control that can be pressed SHALL have a target at least 44 px by 44 px.

#### Scenario: Measure controls on phone
- **WHEN** the phone layout is shown on a touch screen
- **THEN** every button, tab, day on the strip and sheet control is at least 44 px tall and wide

### Requirement: Contrast in both themes
Text and meaningful icons SHALL meet a contrast ratio of at least 4.5 to 1 for text and 3 to 1 for large text and icons, in the light and the dark theme, at desktop, tablet and phone widths.

#### Scenario: Dark theme on phone
- **WHEN** the dark theme is on at 390 px
- **THEN** all text meets the ratios above

### Requirement: No sideways scroll
At widths from 320 px up the page body SHALL NOT scroll sideways.

#### Scenario: Narrow phone
- **WHEN** the page is shown at 320 px
- **THEN** its width equals the viewport width

### Requirement: Widths
The page SHALL use the phone layout under 640 px, the tablet layout from 640 to 1023 px and the desktop layout from 1024 px. Recent changes SHALL sit beside the calendar on desktop and under it on tablet.

#### Scenario: 620 px window
- **WHEN** the page is 620 px wide
- **THEN** the phone layout shows

#### Scenario: Tablet panel
- **WHEN** the page is 768 px wide
- **THEN** Recent changes is under the calendar

### Requirement: Dark mode on every screen
A dark mode control SHALL be in the header on tablet and desktop and beside the view choice on a phone, on the Calendar and the Changes tab.

#### Scenario: Phone Changes tab
- **WHEN** the Changes tab is shown at 390 px
- **THEN** a "Dark" switch is present
