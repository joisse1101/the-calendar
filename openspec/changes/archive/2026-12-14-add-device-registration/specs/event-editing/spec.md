# Spec Delta

## MODIFIED Requirements

### Requirement: Create an event
The system SHALL provide a form for a new event with the fields of the event schema, SHALL show the device's name as the name the change is saved under, and SHALL NOT send a name with the save.

#### Scenario: Valid new event
- **WHEN** the user fills the required fields and saves
- **THEN** the event is created, the form closes and the event appears in the current view
