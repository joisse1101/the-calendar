## MODIFIED Requirements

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
