# Spec Delta

## ADDED Requirements

### Requirement: Change row
Each change SHALL show the editor's badge, then first name, the verb in its change colour, the event title, and below it a short time such as "Just now", "10 min ago" or "Yesterday, 16:42".

#### Scenario: Removal
- **WHEN** "Carol Doe" removed "Old standup" a minute ago
- **THEN** the row reads "Carol removed Old standup" with the time under it

#### Scenario: No changes
- **WHEN** the log is empty
- **THEN** the list says "No changes yet. Add, edit or delete an event and it shows up here."

## REMOVED Requirements

### Requirement: See what changed flow
**Reason**: The boards keep the list always in view (panel or tab) and draw no separate board.
**Migration**: The panel and the Changes tab show the newest 50 entries.
