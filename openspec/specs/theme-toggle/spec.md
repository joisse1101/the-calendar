# theme-toggle Specification

## Purpose
Lets a visitor choose the light or dark theme on any screen, and keeps that choice on the visitor's device so the calendar opens the way they left it.

## Requirements

### Requirement: Toggle on every screen
The system SHALL show a theme toggle on every calendar screen: in the page shell header on tablet and desktop, and as a "Dark" switch beside the view choice on a phone. The admin page and the code screen SHALL have no toggle and SHALL use the chosen theme.

#### Scenario: Toggle in the header
- **WHEN** any screen of the calendar is shown
- **THEN** the theme toggle is present in the place for that width, operable by keyboard and by touch

#### Scenario: Chosen theme elsewhere
- **WHEN** the visitor chose the dark theme and the admin page or the code screen is shown
- **THEN** it is dark

### Requirement: Switching themes
The system SHALL switch every token-based colour on the screen to the other theme when the toggle is used, without a page reload.

#### Scenario: Light to dark
- **WHEN** the theme is light and the visitor uses the toggle
- **THEN** the page uses the dark token set and the toggle reports the dark state to screen readers

### Requirement: Persisted choice
The system SHALL store the chosen theme on the visitor's device and apply it on the next visit before the first paint.

#### Scenario: Reload keeps the choice
- **WHEN** a visitor picks the dark theme and reloads the page
- **THEN** the page opens in the dark theme with no flash of the light theme

### Requirement: First-visit default
When no choice is stored, the system SHALL use the theme the visitor's device prefers, and the light theme when it states no preference.

#### Scenario: Device prefers dark
- **WHEN** a visitor with no stored choice opens the page on a device that prefers dark
- **THEN** the page opens in the dark theme

### Requirement: Unavailable storage
If the device storage is unavailable, the system SHALL still switch themes for the current visit and MUST NOT show an error.

#### Scenario: Storage blocked
- **WHEN** storage access throws an error and the visitor uses the toggle
- **THEN** the theme changes and no error message appears
