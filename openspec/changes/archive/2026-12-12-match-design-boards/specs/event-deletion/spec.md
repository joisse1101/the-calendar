# Spec Delta

## ADDED Requirements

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
