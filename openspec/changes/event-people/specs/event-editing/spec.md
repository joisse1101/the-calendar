## MODIFIED Requirements

### Requirement: Form fields
The event form SHALL have Title, an "All day" switch, Date, Time and a "Who is it for" picker, in that order, SHALL say "Saving as" with the current name, and SHALL turn Time off while All day is on. The edit form SHALL also say "Last changed by" with the first name when the change log tells.

#### Scenario: New event defaults
- **WHEN** the form opens for a new event
- **THEN** the date is the selected day, the time 12:00 and the event is for Everyone

#### Scenario: Length kept on edit
- **WHEN** an event that lasts two hours is moved to another time and saved
- **THEN** the saved event still lasts two hours

#### Scenario: Names changed while the form was open
- **WHEN** a save is refused because a chosen name was disabled meanwhile
- **THEN** the form stays open, says the list of names changed, and no longer selects that name

### Requirement: Readable earlier text
After "Reload their version", the person's earlier text SHALL be shown in the same words the page uses for dates, times and people.

#### Scenario: Earlier date
- **WHEN** the earlier text holds a date and time
- **THEN** it reads like "Saturday 12 December, 09:00" and not as a raw input value

#### Scenario: Earlier people
- **WHEN** the earlier text was for "alice" and "bob"
- **THEN** it reads "For: alice, bob"
