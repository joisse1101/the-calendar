## ADDED Requirements

### Requirement: Repeating events in the views
Each occurrence SHALL show on its date like a single event, with a repeat mark on its chip and "repeats" in its accessible name. The day view SHALL also say the rule in words under it. Opening one SHALL open that occurrence.

#### Scenario: Month
- **WHEN** a weekly series is in the shown month
- **THEN** each of its dates has a chip with the repeat mark

#### Scenario: Day view
- **WHEN** the day view shows an occurrence of a series on Saturdays that ends after 6 times
- **THEN** it says "Every week on Sat, 6 times"

#### Scenario: Multi-day series
- **WHEN** a two-day all-day event repeats weekly
- **THEN** each occurrence is one bar over its two days

#### Scenario: Who changed it
- **WHEN** "bob" changes only one occurrence that "alice" had added
- **THEN** that date says "Last changed by bob" and the others "Last changed by alice"
