# Spec Delta

## MODIFIED Requirements

### Requirement: Marks and colours show who
Events SHALL show who they are for with a colour and marks: a group icon for Everyone, otherwise one mark per name up to three and "+N" for the rest. A name's colour SHALL be its stored colour, one of twelve, or a neutral colour when it has none. An event for several people SHALL use a neutral colour.

#### Scenario: Four people
- **WHEN** an event for four of five names is shown as a chip
- **THEN** it shows three marks and "+1"

#### Scenario: Stored colour
- **WHEN** an event is for a person whose stored colour is red
- **THEN** its chip, marks and phone dots use the red token

#### Scenario: Colour changes
- **WHEN** a person picks a new colour in Settings
- **THEN** their events show the new colour without a reload
