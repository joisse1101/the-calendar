## MODIFIED Requirements

### Requirement: Editor badge on events
The client SHALL show the EditorBadge with the last editor's name on the rows of the day view, and SHALL name the last editor in the edit form. It SHALL show no editor badge in the month view, the week view or the phone day list.

#### Scenario: Badge shows last editor
- **WHEN** "bob" was the last to edit an event and the day view lists it
- **THEN** the row shows an EditorBadge with "bob"

#### Scenario: Edit form
- **WHEN** "Bob Smith" was the last to edit an event and a person opens it
- **THEN** the form says "Last changed by Bob"
