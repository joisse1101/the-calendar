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
The system MUST block a save without a title or a date and show a message saying what is missing. Typing SHALL clear the message.

#### Scenario: End before start
- **WHEN** a new or edited event is saved
- **THEN** the form derives the end from the date and time, so an end earlier than the start cannot be sent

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
The event form SHALL have Title, Date, Time, an "All day" switch and a Category choice, SHALL say "Saving as" with the current name, and SHALL turn Time off while All day is on.

#### Scenario: New event defaults
- **WHEN** the form opens for a new event
- **THEN** the date is the selected day, the time 12:00 and the category Other

#### Scenario: Length kept on edit
- **WHEN** an event that lasts two hours is moved to another time and saved
- **THEN** the saved event still lasts two hours

### Requirement: Readable earlier text
After "Reload their version", the person's earlier text SHALL be shown in the same words the page uses for dates, times and categories.

#### Scenario: Earlier date
- **WHEN** the earlier text holds a date and time
- **THEN** it reads like "Saturday 12 December, 09:00" and not as a raw input value
