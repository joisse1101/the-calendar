# Spec Delta

## MODIFIED Requirements

### Requirement: Page addresses open the calendar
The server SHALL answer a read of any address outside `/api` and `/footage` that names no file with the calendar page.

#### Scenario: Reload on the changes route
- **WHEN** a browser reloads `/changes`
- **THEN** the calendar page is returned

#### Scenario: Missing file
- **WHEN** a browser asks for a file under `/assets/` that does not exist
- **THEN** the response is 404

#### Scenario: Missing footage
- **WHEN** a browser asks for an address under `/footage` that names no item
- **THEN** the response is 404, not the calendar page
