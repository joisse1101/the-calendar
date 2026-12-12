# shell-states Specification

## Purpose
Defines the states of the page shell when the calendar is empty, the network is unreachable, or a save clashes with someone else's edit. It tells the person what happened and what they can do next.

## Requirements

### Requirement: Empty state
When there are no events in the loaded range the page SHALL show an empty state with a short message and an add control, at every width.

#### Scenario: Fresh calendar
- **WHEN** the page loads and the server returns no events
- **THEN** the empty message and the add control show, and no error shows

### Requirement: Offline reads
When a read fails because the server cannot be reached, the page SHALL show an offline message and keep the last data it loaded, if any.

#### Scenario: Lose the network after load
- **WHEN** the network drops after events loaded
- **THEN** the offline message shows and the loaded events stay on screen

#### Scenario: Lose the network before load
- **WHEN** the first read fails
- **THEN** the offline message shows with a retry control, and the empty state does not show

### Requirement: Offline writes disabled
While offline, controls that create, change or delete an event SHALL be disabled and the page SHALL say why.

#### Scenario: Try to add while offline
- **WHEN** the page is offline and the person looks at the add control
- **THEN** it is disabled and the message says changes cannot be saved until the connection returns

### Requirement: Recovery
When a read or retry succeeds after an offline period the page SHALL remove the offline message and enable the write controls.

#### Scenario: Connection returns
- **WHEN** the person presses retry and the server answers
- **THEN** the offline message goes away, the data refreshes and the write controls are enabled

### Requirement: Edit clash state
When a save returns 409 because the event changed since the person loaded it, the page SHALL keep the form open with the person's unsaved text and show the clash state with a "Reload their version" choice.

#### Scenario: Stale save
- **WHEN** a save returns 409
- **THEN** the form stays open with the person's text, and the clash message names the choice "Reload their version"

#### Scenario: Choose reload
- **WHEN** the person picks "Reload their version"
- **THEN** the form shows the latest saved event, and the person's earlier text is shown for copying until they close the form

#### Scenario: Save again after reload
- **WHEN** the person edits the reloaded event and saves
- **THEN** the save uses the new version and succeeds if nobody changed it again

### Requirement: Clash on a deleted event
When a save returns 409 because the event no longer exists, the clash state SHALL say the event was deleted and SHALL NOT offer to reload it.

#### Scenario: Event deleted by someone else
- **WHEN** the person saves an event that someone else deleted
- **THEN** the clash message says it was deleted and the form can be closed

### Requirement: States work at every width
The empty, offline and clash states SHALL be usable at desktop, tablet and phone widths, and on phone the clash state SHALL show inside the bottom sheet.

#### Scenario: Clash on phone
- **WHEN** a save returns 409 on a phone
- **THEN** the clash state shows inside the form's bottom sheet and its controls are at least 44 px
