## ADDED Requirements

### Requirement: Focus when the form opens
When the form opens for a new event, the system SHALL put focus in the Title input. When it opens for an existing event, the system SHALL NOT focus any input, so that a touch keyboard does not open over the details, and SHALL put focus on the form's sheet or dialog so that Tab stays inside it and Escape closes it. This SHALL hold at every width.

#### Scenario: New event focuses the title
- **WHEN** the user opens the form to add an event
- **THEN** the Title input has focus

#### Scenario: Existing event does not focus an input
- **WHEN** the user opens an existing event
- **THEN** no input has focus and the focus is inside the sheet or dialog

#### Scenario: Keyboard still works after an existing event opens
- **WHEN** an existing event is open and the user presses Tab, or Escape
- **THEN** focus moves to the first control inside the form, or the form closes
