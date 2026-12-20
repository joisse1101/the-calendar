# web-app-hosting Specification

## Purpose
Lets one running calendar server deliver both the web page and the API, so that an installed calendar needs no development tools.

## Requirements

### Requirement: One address serves page and API
When it is given a built web page, the server SHALL deliver the page, its files and the `/api` endpoints on the same port.

#### Scenario: Opening the calendar
- **WHEN** a browser opens `/`
- **THEN** the response is the calendar page, and the page's requests to `/api` on the same address succeed

#### Scenario: No web page given
- **WHEN** the server is started without a built web page
- **THEN** the API works and `/` answers 404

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

### Requirement: API answers stay JSON
The server SHALL answer an unknown address under `/api` with the standard JSON error, never with the web page.

#### Scenario: Unknown API route
- **WHEN** a client asks for `/api/nothing`
- **THEN** the response is 404 with the error code `not_found`

### Requirement: Only page files are served
The server SHALL NOT deliver any file from outside the built web page.

#### Scenario: Path climbing
- **WHEN** a request path tries to climb out of the web page folder with `..`, encoded or not
- **THEN** no file from outside that folder is returned
