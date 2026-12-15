## MODIFIED Requirements

### Requirement: Exported design values replace placeholders
The token file SHALL define the colour, shape, size and font tokens of the design system "The Calendar" under the design system's names, with its values, except the category tokens, which nothing uses once categories are removed. A value MUST be changed only when a listed text pair would fall below 4.5:1, and the change SHALL be noted beside the value.

#### Scenario: Swap without component edits
- **WHEN** a value in the token file changes
- **THEN** no component or style file other than the token file needs to change, and the contrast test runs against the new value

#### Scenario: Design names and values
- **WHEN** the light and dark token blocks are read
- **THEN** they define the design system's names, such as `--bg-main`, `--brand-accent` and `--editor-0`

#### Scenario: A design value that fails contrast
- **WHEN** a design colour does not reach 4.5:1 in a listed pair
- **THEN** the token file holds the adjusted value with a note of the design value
