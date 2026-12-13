# Spec Delta

## MODIFIED Requirements

### Requirement: Toggle on every screen
The system SHALL show a theme toggle on every calendar screen: in the page shell header on tablet and desktop, and as a "Dark" switch beside the view choice on a phone. The admin page and the code screen SHALL have no toggle and SHALL use the chosen theme.

#### Scenario: Toggle in the header
- **WHEN** any screen of the calendar is shown
- **THEN** the theme toggle is present in the place for that width, operable by keyboard and by touch

#### Scenario: Chosen theme elsewhere
- **WHEN** the visitor chose the dark theme and the admin page or the code screen is shown
- **THEN** it is dark
