## MODIFIED Requirements

### Requirement: Loading and error display
The system SHALL show a loading indicator while events it cannot yet show are fetched, and a retry action when the fetch fails. After a first successful load the view SHALL stay on screen while another range loads, without the previous range's events and without saying the range is empty.

#### Scenario: First load
- **WHEN** the page opens and the events have not arrived
- **THEN** a loading indicator is shown in place of the view

#### Scenario: Move to a range not seen before
- **WHEN** a user moves to the next period and its events have not arrived
- **THEN** the view of the new period stays on screen with no events, no event count and no empty message

#### Scenario: Indicator moves nothing
- **WHEN** another range is loading after the first successful load
- **THEN** the loading indicator is announced to assistive technology and takes no space in the page

#### Scenario: Fetch fails
- **WHEN** the events request fails for a range that was never read
- **THEN** an error message and a retry action are shown and no events of another range are shown

## ADDED Requirements

### Requirement: Ranges seen before
The system SHALL show the events of a range it has already read as soon as that range is chosen again, and SHALL read the range again in the background. A successful save or delete SHALL make it forget the ranges it is not showing.

#### Scenario: Return to a period
- **WHEN** a user moves to the next month and back again
- **THEN** the first month's events are on screen before the new read answers

#### Scenario: Someone else changed the period
- **WHEN** a user returns to a period that another person has changed since it was read
- **THEN** the remembered events show first and are replaced by the new ones when the read answers

#### Scenario: After a save
- **WHEN** a user saves or deletes an event and then moves to another period seen before
- **THEN** that period is read as a range not seen before

#### Scenario: Background read fails
- **WHEN** reading a remembered range again fails with an answer from the server
- **THEN** the remembered events stay and an error message with a retry action is shown
