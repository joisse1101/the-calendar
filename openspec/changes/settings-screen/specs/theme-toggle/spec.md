# Spec Delta

## MODIFIED Requirements

### Requirement: Toggle on every screen
The system SHALL show the theme toggle only in the Appearance section of the Settings screen, as a "Dark mode" switch. No other screen SHALL have a toggle, and every screen SHALL use the chosen theme.

#### Scenario: Toggle in the header
- **WHEN** the Settings screen is shown at any width
- **THEN** a "Dark mode" switch is present, operable by keyboard and by touch

#### Scenario: No toggle elsewhere
- **WHEN** the calendar, the Changes tab or the admin page is shown
- **THEN** it has no dark mode control

#### Scenario: Chosen theme elsewhere
- **WHEN** the visitor chose the dark theme and the admin page or the code screen is shown
- **THEN** it is dark

### Requirement: Switching themes
The system SHALL switch every token-based colour on the screen to the other theme when the switch is used, without a page reload.

#### Scenario: Light to dark
- **WHEN** the theme is light and the visitor turns the Dark mode switch on
- **THEN** the page uses the dark token set and the switch reports the on state to screen readers
