# Spec Delta

## MODIFIED Requirements

### Requirement: Exported design values replace placeholders
The token file SHALL define the colour, shape, size and font tokens of the design system "The Calendar" under the design system's names, with its values, except the category tokens, which nothing uses once categories are removed. A value MUST be changed only when a listed text pair would fall below 4.5:1, and the change SHALL be noted beside the value.

#### Scenario: Swap without component edits
- **WHEN** a value in the token file changes
- **THEN** no component or style file other than the token file needs to change, and the contrast test runs against the new value

#### Scenario: Design names and values
- **WHEN** the light and dark token blocks are read
- **THEN** they define the design system's names, such as `--bg-main` and `--brand-accent`

#### Scenario: A design value that fails contrast
- **WHEN** a design colour does not reach 4.5:1 in a listed pair
- **THEN** the token file holds the adjusted value with a note of the design value

## ADDED Requirements

### Requirement: Person colour tokens
The token file SHALL define one token for each of the twelve person colours (blue, purple, coral, lime, pink, teal, amber, green, red, indigo, brown, slate) and one for the neutral colour, in the light and the dark set, under the names `--person-<colour>` and `--person-none`. The four `--editor-N` tokens SHALL not exist. Each person token SHALL have the contrast the existing tests ask of the editor colours (the badge ring, the event chip, the phone band and dot against their backgrounds) in both themes.

#### Scenario: Twelve and a neutral
- **WHEN** the light and dark token blocks are read
- **THEN** each defines the twelve person tokens and `--person-none`

#### Scenario: Contrast
- **WHEN** the contrast test runs over every person token in both themes
- **THEN** each pair that the test lists for the editor colours passes
