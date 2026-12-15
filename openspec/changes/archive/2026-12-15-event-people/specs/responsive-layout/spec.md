## MODIFIED Requirements

### Requirement: Bottom sheets on phone
At phone width the event form, the "Whose calendar" filter and the admin page's two dialogs SHALL open as bottom sheets. A sheet SHALL close on a close control ("Done" for the filter) and on the Escape key, and focus SHALL return to the control that opened it.

#### Scenario: Open the event form
- **WHEN** the person taps an event or the add control on a phone
- **THEN** the form opens as a bottom sheet over the page

#### Scenario: Close a sheet
- **WHEN** the person presses the close control
- **THEN** the sheet closes and focus returns to the opener

### Requirement: Phone calendar view
At phone width (390 x 844 px) the Calendar tab SHALL show a Month or Week choice beside a "Showing: <names>" button, a day grid with a dot per event in the colours of its people, the selected day's events with their time and names, and an "Add event on <day>" button above the tab bar. The button SHALL open a sheet "Whose calendar" with the people picker and "Done".

#### Scenario: Pick a day on the strip
- **WHEN** the person taps a day
- **THEN** the day list shows that day's events in time order and the add button names that day

#### Scenario: Day without events
- **WHEN** the selected day has no events
- **THEN** the day list says "Nothing planned for this day." and the footer button is the add control

#### Scenario: Filter sheet
- **WHEN** the person opens the sheet, chooses "bob" and presses "Done"
- **THEN** the sheet closes, the button reads "Showing: bob" and the grid and list show the filtered events

### Requirement: Dark mode on every screen
A dark mode control SHALL be in the header on tablet and desktop and in the name strip on a phone, on the Calendar and the Changes tab.

#### Scenario: Phone Changes tab
- **WHEN** the Changes tab is shown at 390 px
- **THEN** a "Dark" switch is present

## ADDED Requirements

### Requirement: Tablet structure and filter
At a width of 768 px the page SHALL keep the desktop structure, including the people filter above the calendar.

#### Scenario: Filter at 768 px
- **WHEN** the calendar is shown at 768 px
- **THEN** the "Showing" picker is above the selected day

## REMOVED Requirements

### Requirement: Tablet layout
**Reason**: It was about hiding the month cells' editor badges, which no width shows any more.
**Migration**: "Tablet structure and filter" replaces it.

### Requirement: Legend visible
**Reason**: The legend explained category colours, and categories are removed. People are named in words.
**Migration**: None.
