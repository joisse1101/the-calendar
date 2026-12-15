## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: Clearing an end
An end date or end time SHALL be clearable with a "Clear" control beside its label, named "Clear end date" or "Clear end time". Entering or clearing a value SHALL move nothing in the form, and after clearing, focus SHALL be on the emptied field.

#### Scenario: Clear an end time
- **WHEN** the person presses "Clear end time"
- **THEN** "Ends" is empty, has focus, and the control is hidden but keeps its space

#### Scenario: Saved without an end
- **WHEN** an event's end date is cleared and saved
- **THEN** the event has no end
