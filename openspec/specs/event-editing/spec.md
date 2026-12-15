# event-editing Specification

## Purpose
Defines how anyone creates and edits a calendar event through a form, including validation and the handling of a save that is out of date.

## Requirements

### Requirement: Create an event
The system SHALL provide a form for a new event with the fields of the event schema, SHALL show the device's name as the name the change is saved under, and SHALL NOT send a name with the save.

#### Scenario: Valid new event
- **WHEN** the user fills the required fields and saves
- **THEN** the event is created, the form closes and the event appears in the current view

### Requirement: Edit an event
The system SHALL open the same form filled with the event's current values and SHALL send the event's version number with the save.

#### Scenario: Valid edit
- **WHEN** the user changes a field and saves
- **THEN** the event is updated with the version sent, and the view shows the new values

### Requirement: Form validation
The system MUST block a save without a title, a date or a start time, with an end date before the start date, or with an end time that is not after the start time, and SHALL show a message saying what is wrong, linked to its field. Typing SHALL clear the message.

#### Scenario: End before start
- **WHEN** an end time earlier than the start time is entered and the event is saved
- **THEN** no request is sent and the message is linked to "Ends"

#### Scenario: End date before start date
- **WHEN** an all-day event with an end date before its start date is saved
- **THEN** no request is sent and "The end date is before the start date." is shown

#### Scenario: End time not after start
- **WHEN** "Ends" is the same as or before "Starts"
- **THEN** no request is sent and "The end time must be after the start time." is shown

#### Scenario: No start time
- **WHEN** a timed event is saved with an empty "Starts"
- **THEN** no request is sent and "Pick a start time." is shown

#### Scenario: No title
- **WHEN** the user saves with an empty title
- **THEN** no request is sent and "Give the event a title." is shown

#### Scenario: No date
- **WHEN** the user saves with no date
- **THEN** no request is sent and "Pick a date." is shown

### Requirement: Save failure feedback
The system SHALL keep the form open with the user's input and show a message when a save fails, and SHALL show a stale-version message when the server answers 409.

#### Scenario: Save does not arrive
- **WHEN** a save of "Pottery class" fails without an answer or with a server error
- **THEN** the form says `Couldn't save "Pottery class". Check your connection and try again.`

#### Scenario: Stale save
- **WHEN** the server answers 409 to a save
- **THEN** the form stays open with the user's input and a message says the event changed and offers "Reload their version"

#### Scenario: Rate limit
- **WHEN** the server answers 429 to a save
- **THEN** the form stays open and a message asks the user to try again shortly

### Requirement: Form fields
The event form SHALL have Title, an "All day" switch, the date and time fields and a "Who is it for" picker, in that order, and SHALL say "Saving as" with the current name. With All day on the date and time fields SHALL be "Start date" and an optional "End date"; with it off, "Date", "Starts" and an optional "Ends". The edit form SHALL also say "Last changed by" with the first name when the change log tells.

#### Scenario: New event defaults
- **WHEN** the form opens for a new event
- **THEN** the date is the selected day, "Starts" is 12:00, "Ends" is empty and the event is for Everyone

#### Scenario: All day
- **WHEN** All day is switched on
- **THEN** the form shows "Start date" and "End date" and no time field

#### Scenario: End is not moved
- **WHEN** an event from 10:00 to 12:00 has only its start changed to 11:00 and is saved
- **THEN** it runs from 11:00 to 12:00

#### Scenario: Length kept on edit
- **WHEN** an event with a stored time zone that lasts two hours has only its title changed and is saved
- **THEN** its start, end and time zone are sent as they were stored

#### Scenario: Old event over several days
- **WHEN** a timed event that ends on a later day is opened, renamed and saved
- **THEN** "Ends" is empty and the saved event has no end

#### Scenario: Names changed while the form was open
- **WHEN** a save is refused because a chosen name was disabled meanwhile
- **THEN** the form stays open, says the list of names changed, and no longer selects that name

### Requirement: Readable earlier text
After "Reload their version", the person's earlier text SHALL be shown in the same words the page uses for dates, times and people, with any end date or end time.

#### Scenario: Earlier date
- **WHEN** the earlier text holds a date and time
- **THEN** it reads like "Saturday 12 December, 09:00" and not as a raw input value

#### Scenario: Earlier people
- **WHEN** the earlier text was for "alice" and "bob"
- **THEN** it reads "For: alice, bob"

#### Scenario: Earlier end
- **WHEN** the earlier text ran from 09:00 to 10:00
- **THEN** its time reads "09:00 to 10:00"

### Requirement: Clearing an end
An end date or end time SHALL be clearable with a "Clear" control beside its label, named "Clear end date" or "Clear end time". Entering or clearing a value SHALL move nothing in the form, and after clearing, focus SHALL be on the emptied field.

#### Scenario: Clear an end time
- **WHEN** the person presses "Clear end time"
- **THEN** "Ends" is empty, has focus, and the control is hidden but keeps its space

#### Scenario: Saved without an end
- **WHEN** an event's end date is cleared and saved
- **THEN** the event has no end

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
