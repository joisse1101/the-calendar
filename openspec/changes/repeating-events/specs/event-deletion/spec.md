## ADDED Requirements

### Requirement: Delete part of a series
For a repeating event the delete SHALL take the scope chosen in the form, and the confirm dialog SHALL say what goes: "Only the one on 12 Dec.", "The one on 12 Dec and every one after it." or "Every event in the series.", between the two sentences of the delete wording. No second question about scope SHALL be asked.

#### Scenario: One event
- **WHEN** delete is pressed with "This event" chosen on 12 December
- **THEN** the dialog says `This removes "Pottery class" for everyone. Only the one on 12 Dec. The change is recorded under Alice.`

#### Scenario: Stale
- **WHEN** the series changed meanwhile and the delete is confirmed
- **THEN** the dialog says it changed and nothing is removed
