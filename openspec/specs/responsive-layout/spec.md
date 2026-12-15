# responsive-layout Specification

## Purpose
Defines how the one calendar page adapts to desktop, tablet and phone widths, which parts show at each width, and the touch and contrast rules. It keeps the data and markup the same at every width.

## Requirements

### Requirement: One markup and one data set at every width
The page SHALL render the same markup and read the same data at desktop, tablet and phone widths. Width SHALL change only presentation, through CSS and a viewport check.

#### Scenario: Same events at two widths
- **WHEN** the same calendar is shown at 1280 px and at 390 px
- **THEN** every event visible in the month at 1280 px is reachable at 390 px, and no extra request is made because of the width

### Requirement: Phone calendar view
At phone width (390 x 844 px) the Calendar tab SHALL show a Month or Week choice beside a "Showing: <names>" button, a day grid with a titled bar across the days of each multi-day event and a dot per other event in the colours of its people, the selected day's events with their time and names, and an "Add event on <day>" button above the tab bar. The button SHALL open a sheet "Whose calendar" with the people picker and "Done". A week SHALL hold at most two bars over one day; a further multi-day event is a dot.

#### Scenario: Pick a day on the strip
- **WHEN** the person taps a day
- **THEN** the day list shows that day's events in order and the add button names that day

#### Scenario: Day without events
- **WHEN** the selected day has no events
- **THEN** the day list says "Nothing planned for this day." and the footer button is the add control

#### Scenario: Filter sheet
- **WHEN** the person opens the sheet, chooses "bob" and presses "Done"
- **THEN** the sheet closes, the button reads "Showing: bob" and the grid and list show the filtered events

#### Scenario: Multi-day bar
- **WHEN** an all-day event runs over two days of a week
- **THEN** one bar with its title spans both days and each day's name says its title and "day n of 2"

### Requirement: Phone tab bar
At phone width the page SHALL show a tab bar with a Calendar tab and a Changes tab. The tab bar SHALL stay in view, and the current tab SHALL be marked.

#### Scenario: Switch to Changes
- **WHEN** the person taps the Changes tab
- **THEN** the change log shows and the Changes tab is marked current

### Requirement: Bottom sheets on phone
At phone width the event form, the "Whose calendar" filter and the admin page's two dialogs SHALL open as bottom sheets. A sheet SHALL close on a close control ("Done" for the filter) and on the Escape key, and focus SHALL return to the control that opened it.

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
A dark mode control SHALL be in the header on tablet and desktop and in the name strip on a phone, on the Calendar and the Changes tab.

#### Scenario: Phone Changes tab
- **WHEN** the Changes tab is shown at 390 px
- **THEN** a "Dark" switch is present

### Requirement: Tablet structure and filter
At a width of 768 px the page SHALL keep the desktop structure, including the people filter above the calendar.

#### Scenario: Filter at 768 px
- **WHEN** the calendar is shown at 768 px
- **THEN** the "Showing" picker is above the selected day
