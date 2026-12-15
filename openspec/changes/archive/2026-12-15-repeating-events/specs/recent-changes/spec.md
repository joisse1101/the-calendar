## ADDED Requirements

### Requirement: Wording for part of a series
A change or delete of a series SHALL be logged once, and its entry SHALL end with "(this event, 12 Dec)", "(this and following, 12 Dec)" or "(all events)".

#### Scenario: One event
- **WHEN** "alice" renames one occurrence on 12 December to "Pottery class"
- **THEN** the list reads "alice edited Pottery class (this event, 12 Dec)"

#### Scenario: Deleted series
- **WHEN** all events of a series are deleted
- **THEN** one entry reads "removed" with the title and "(all events)"
