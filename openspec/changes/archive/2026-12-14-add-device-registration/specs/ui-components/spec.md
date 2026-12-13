# Spec Delta

## MODIFIED Requirements

### Requirement: Page shell
The system SHALL provide a page shell whose header holds the wordmark, previous, next, the period title, Today, the view selector, the dark mode toggle, the Admin link for admins, the device's name and "Add event" on tablet and desktop, with a content area and a legend of event categories.

#### Scenario: Placeholder present
- **WHEN** the shell is rendered for a device named "alice"
- **THEN** it shows "This device" and "alice", and nothing there can be activated

#### Scenario: Header on desktop
- **WHEN** the shell is shown at 1440 px
- **THEN** every listed header control is present

#### Scenario: Header on phone
- **WHEN** the shell is shown at 390 px
- **THEN** the header holds the title, previous, next and Today, and a strip below it reads "This device: <name>" with the Admin link for admins
