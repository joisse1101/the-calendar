## ADDED Requirements

### Requirement: A series keeps its time zone
Saving a repeating event from a browser in another time zone SHALL keep the series' zone and weekdays unless the person changes them.

#### Scenario: Rule changed from another zone
- **WHEN** a London Saturday series just after midnight is opened in New York and only its end is changed for all events
- **THEN** it still happens on Saturdays in London

#### Scenario: Time changed from another zone
- **WHEN** only its time is changed for all events there
- **THEN** dates removed earlier stay removed

### Requirement: Repeat fields
The form SHALL have "Repeats" between the date and time fields and "Who is it for", with "Does not repeat", "Every day", "Every week", "Every month", "Every year" and "Custom…", and SHALL describe the chosen rule in words below it.

#### Scenario: Weekly
- **WHEN** "Every week" is chosen for Saturday 12 December
- **THEN** the form says "Every week on Sat"

#### Scenario: Custom weekly
- **WHEN** "Custom…" is chosen
- **THEN** it offers "Repeat every" with a number and a unit, weekday toggles for weeks, and "Ends" with "Never", "On date" and "After" N times

#### Scenario: Custom monthly and yearly
- **WHEN** the unit is months, or years
- **THEN** it offers "Day 12" or "The second Saturday", or says "Repeats on 12 December. Change the date above to move it."

### Requirement: Custom rule validation
The form MUST block a save with an interval below 1, no weekday, a repeat end before the first day or a count below 1, and SHALL say which, linked to its field.

#### Scenario: Rule with no date
- **WHEN** a series starting on a Wednesday, Mondays only, ends on the next day
- **THEN** no request is sent and "Pick a repeat end date on or after the first day." is shown

#### Scenario: No weekday
- **WHEN** every weekday is deselected and the event is saved
- **THEN** no request is sent and "Pick at least one day to repeat on." is shown

### Requirement: Choosing what a change applies to
The edit form of a repeating event SHALL show "This event repeats. Change or delete" with "This event" (the default), "This and following" and "All events" above the fields. With "This event" the repeat fields SHALL be replaced by "Only this date changes. Pick another choice above to change how it repeats."

#### Scenario: Default
- **WHEN** an occurrence is opened
- **THEN** "This event" is chosen, the date is that occurrence's and no repeat field shows

#### Scenario: All events
- **WHEN** "All events" is chosen
- **THEN** the repeat fields show the series' rule

#### Scenario: Reload after a clash
- **WHEN** a save of an occurrence is refused as out of date and the person reloads
- **THEN** the form shows that occurrence as now saved, or says it was deleted
