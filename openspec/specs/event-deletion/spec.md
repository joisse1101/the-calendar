# event-deletion Specification

## Purpose
Defines how anyone deletes a calendar event, with a confirmation step and clear waiting and failure feedback.

## Requirements

### Requirement: Confirm before delete
The system SHALL ask for confirmation in a dialog before it deletes an event, and SHALL send nothing if the user cancels.

#### Scenario: Cancel
- **WHEN** the user cancels the dialog
- **THEN** the event stays and no delete request is sent

### Requirement: Waiting state
The system SHALL show a waiting state in the dialog and disable its actions while the delete request is in flight.

#### Scenario: Request in flight
- **WHEN** the user confirms and the server has not yet answered
- **THEN** the dialog shows it is waiting and cannot be confirmed again

### Requirement: Successful delete
The system SHALL send the event's version number with the delete, and on success close the dialog and remove the event from the view.

#### Scenario: Delete succeeds
- **WHEN** the server accepts the delete
- **THEN** the dialog closes and the event no longer appears

### Requirement: Failed delete
The system SHALL keep the dialog open with a failure message and a retry action when the delete fails, and SHALL show a stale-version message when the server answers 409.

#### Scenario: Server error
- **WHEN** the delete request fails
- **THEN** the dialog shows a failure message and the user can retry or cancel

#### Scenario: Stale delete
- **WHEN** the server answers 409
- **THEN** the dialog shows that the event changed meanwhile and the event is not removed

### Requirement: Delete wording
The confirm dialog SHALL be titled "Delete this event?", SHALL name the event and the person the change is recorded under, and SHALL offer "Delete event" and "Cancel", with focus starting on Cancel. Escape, Cancel and a press outside the dialog SHALL close it without deleting.

#### Scenario: Question
- **WHEN** Bob Smith asks to delete "Market day"
- **THEN** the dialog says `This removes "Market day" for everyone. The change is recorded under Bob Smith.`

#### Scenario: Press outside
- **WHEN** the person presses outside the open dialog
- **THEN** it closes and no delete request is sent

#### Scenario: Failure text
- **WHEN** the delete fails without an answer or with a server error
- **THEN** the dialog says `Couldn't delete "Market day". Check your connection and try again.` and its buttons work again

### Requirement: Delete part of a series
For a repeating event the delete SHALL take the scope chosen in the form, and the confirm dialog SHALL say what goes: "Only the one on 12 Dec.", "The one on 12 Dec and every one after it." or "Every event in the series.", between the two sentences of the delete wording. No second question about scope SHALL be asked.

#### Scenario: One event
- **WHEN** delete is pressed with "This event" chosen on 12 December
- **THEN** the dialog says `This removes "Pottery class" for everyone. Only the one on 12 Dec. The change is recorded under Alice.`

#### Scenario: Stale
- **WHEN** the series changed meanwhile and the delete is confirmed
- **THEN** the dialog says it changed and nothing is removed
