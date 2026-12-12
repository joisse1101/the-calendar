# design-tokens Specification

## Purpose
Defines the single set of named design values (tokens) that every screen of the calendar uses for colour, size and type, in a light and a dark theme, so the screens stay consistent and readable.

## Requirements

### Requirement: One shared token stylesheet
The system SHALL provide one stylesheet that defines every design token by name, and every screen and component MUST take colours, spacing, type sizes, radii and the focus ring from those tokens.

#### Scenario: No literal values in component styles
- **WHEN** the style files of the components and the page shell are scanned
- **THEN** they contain no literal colour value and no literal size outside the token stylesheet

### Requirement: Light and dark token sets
The token stylesheet SHALL define every colour token in both a light theme and a dark theme under the same token names.

#### Scenario: Same names in both themes
- **WHEN** the colour tokens of the light theme and the dark theme are compared
- **THEN** both themes define exactly the same set of names

### Requirement: Text contrast
Every token pair used for text on a background SHALL have a contrast ratio of at least 4.5:1 in the light theme and in the dark theme.

#### Scenario: All listed pairs pass
- **WHEN** the contrast test computes the ratio of each listed text and background pair in both themes
- **THEN** every ratio is at least 4.5:1

#### Scenario: A failing pair is caught
- **WHEN** a token value changes so that a listed pair falls below 4.5:1
- **THEN** the contrast test fails and names the pair and the theme

### Requirement: Exported design values replace placeholders
The token file SHALL take its values from the exported token file of the design system "The Calendar" when that file is in the repository, and until then SHALL hold placeholder values under the final token names.

#### Scenario: Swap without component edits
- **WHEN** the exported design values replace the placeholder values in the token file
- **THEN** no component or style file other than the token file needs to change, and the contrast test runs against the new values

### Requirement: Visible focus indicator
The system SHALL show a focus indicator drawn from a focus token on every interactive element when it is focused by keyboard, with a contrast of at least 3:1 against its surroundings in both themes.

#### Scenario: Keyboard focus
- **WHEN** a user tabs to a button, switch or view selector option
- **THEN** a focus ring from the focus token is visible around it
