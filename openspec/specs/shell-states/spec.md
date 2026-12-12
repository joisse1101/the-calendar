# shell-states Specification

## Purpose
Defines the states of the page shell when the calendar is empty, the network is unreachable, or a save clashes with someone else's edit. It tells the person what happened and what they can do next.

## Requirements

### Requirement: Empty state
When a view has nothing to show, the page SHALL say so once, with at most one add control beside the message, and no page-wide "no events" block SHALL be added.

#### Scenario: Fresh calendar
- **WHEN** the phone page loads and the server returns no events
- **THEN** the day list says "Nothing planned for this day.", no error shows and the only add control is the footer button

### Requirement: Offline reads
When a read fails because the server cannot be reached, the page SHALL show "Refresh failed" in the header and the banner "Can't reach the server. What you see may be out of date." with Retry, and keep the last data it loaded, if any.

#### Scenario: Lose the network after load
- **WHEN** the network drops after events loaded
- **THEN** the offline message shows and the loaded events stay on screen

#### Scenario: Lose the network before load
- **WHEN** the first read fails
- **THEN** the offline message shows with a retry control, and no empty message shows

### Requirement: Recovery
When a read or retry succeeds after an offline period the page SHALL remove the offline message and refresh the data.

#### Scenario: Connection returns
- **WHEN** the person presses retry and the server answers
- **THEN** the offline message goes away and the data refreshes

### Requirement: Edit clash state
When a save returns 409 because the event changed since the person loaded it, the page SHALL keep the form open with the person's unsaved text and show a banner that names who changed it and when, when the change log tells, with a "Reload their version" choice.

#### Scenario: Stale save
- **WHEN** a save returns 409 after "Alice Doe" changed the event
- **THEN** the banner names "Alice Doe" and offers "Reload their version"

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

### Requirement: Writes stay usable offline
While offline, the add, save and delete controls SHALL stay usable, and a write that cannot reach the server SHALL fail with its failure message and keep what was typed.

#### Scenario: Save while offline
- **WHEN** the page is offline and the person saves
- **THEN** the form stays open with the text and says the event could not be saved

### Requirement: Offline message on the change list
The Changes tab and the Recent changes panel SHALL show the offline message, not a general load error, when the change log cannot be read because the server cannot be reached.

#### Scenario: Changes tab offline
- **WHEN** the Changes tab is opened with no connection
- **THEN** it says the server cannot be reached and offers Retry
