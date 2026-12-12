# request-rate-limit Specification

## Purpose
Limits how many requests one client address can make, so that open write access cannot be used to flood the calendar.

## Requirements

### Requirement: Per-IP request limit
The system SHALL allow at most 120 requests per client IP address in any 60-second window across all `/api` endpoints, and SHALL refuse further requests in that window with status 429.

#### Scenario: Within the limit
- **WHEN** one address makes 120 requests in a window
- **THEN** all 120 are handled normally

#### Scenario: Over the limit
- **WHEN** the same address makes a 121st request in the window
- **THEN** the response is 429 with the standard error body

### Requirement: Retry hint
The system SHALL send a `Retry-After` header, in whole seconds until the window ends, with every 429 response.

#### Scenario: Header on refusal
- **WHEN** a request is refused with 429
- **THEN** the response carries `Retry-After` with a number of seconds of 1 or more

### Requirement: Addresses are counted apart
The system SHALL count each client IP address separately, so one address over the limit does not block another.

#### Scenario: Second address unaffected
- **WHEN** one address is refused with 429
- **THEN** a request from a different address is still handled

### Requirement: Window resets
The system SHALL accept requests from an address again once its window has ended.

#### Scenario: After the window
- **WHEN** 60 seconds have passed since an address was refused
- **THEN** its next request is handled normally
