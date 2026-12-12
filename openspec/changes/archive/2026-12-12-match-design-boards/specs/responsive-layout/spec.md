# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: Phone calendar view
At phone width (390 x 844 px) the Calendar tab SHALL show a Month or Week choice, a day grid with a dot per event, the legend, the selected day's events with their editor badges, and an "Add event on <day>" button above the tab bar.

#### Scenario: Pick a day on the strip
- **WHEN** the person taps a day
- **THEN** the day list shows that day's events in time order and the add button names that day

#### Scenario: Day without events
- **WHEN** the selected day has no events
- **THEN** the day list says "Nothing planned for this day." and the footer button is the add control

### Requirement: Routes
The page SHALL expose a route for the calendar and a route for the change log. On a phone the change log route SHALL show the Changes tab; on tablet and desktop it SHALL show the calendar with the Recent changes panel.

#### Scenario: Reload on the Changes route
- **WHEN** the person reloads the change log route on a phone
- **THEN** the Changes tab shows as current

#### Scenario: Change log route on desktop
- **WHEN** the person opens the change log route at 1440 px
- **THEN** the calendar and the Recent changes panel show

#### Scenario: Unknown route
- **WHEN** the person opens a route that does not exist
- **THEN** the calendar shows
