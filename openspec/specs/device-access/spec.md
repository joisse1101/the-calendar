# device-access Specification

## Purpose
Decides which devices can reach the calendar: how a browser becomes a registered device through a security code, what a new or blocked device sees, and what the server refuses it.

## Requirements

### Requirement: Device identity without sign-in
The system SHALL identify a browser by a secret it keeps between visits, set by the server and unreadable by page scripts. The server MUST NOT store the secret itself, only a value it cannot be recovered from.

#### Scenario: Reload keeps the identity
- **WHEN** a registered browser reloads the calendar or comes back another day
- **THEN** it opens the calendar without a code

#### Scenario: Cleared browser data
- **WHEN** a browser's stored data is cleared and it opens the calendar
- **THEN** it is treated as a new device and shows a code

#### Scenario: Forged identity
- **WHEN** a request carries an identity the server never issued
- **THEN** it is treated as a new device

### Requirement: Device state
The system SHALL answer `POST /api/device/session` with the device's state: `pending` with its code and expiry, `registered` with its name, its name id, its admin right and every name with its id and disabled flag in id order, or `blocked` when its name is disabled. This SHALL be the only API request that an unregistered or blocked device is served.

#### Scenario: New device
- **WHEN** a browser with no identity asks for its state
- **THEN** it receives an identity and the state `pending` with a code

#### Scenario: Registered device
- **WHEN** a registered device under an enabled name asks for its state
- **THEN** it receives `registered` with its name, its name id, whether it is an admin and the list of names

#### Scenario: Blocked device
- **WHEN** a device whose name is disabled asks for its state
- **THEN** it receives `blocked` and no code

### Requirement: Security code
A code SHALL be 6 characters from letters and digits that are not easily confused, shown as two groups of three. A code SHALL register at most one device and SHALL expire 10 minutes after it was made.

#### Scenario: Code runs out
- **WHEN** a waiting device asks for its state after its code expired
- **THEN** it receives a different code, and the old one registers nothing

#### Scenario: Code used once
- **WHEN** a code that already registered a device is used again
- **THEN** nothing is registered

#### Scenario: Typing is forgiving
- **WHEN** an admin types a code in lower case or without the hyphen
- **THEN** it is accepted as the same code

### Requirement: Refusal of unregistered and blocked devices
The server SHALL refuse every other `/api` request from a device that is not registered with status 401, and from a blocked device with status 403, and MUST NOT include any event, change log or admin data in the answer.

#### Scenario: Read without registration
- **WHEN** an unregistered client asks for events, one event, the change log or admin data
- **THEN** the response is 401 with the standard error body and no data

#### Scenario: Write without registration
- **WHEN** an unregistered client creates, edits or deletes an event
- **THEN** the response is 401 and nothing changes

#### Scenario: Blocked device
- **WHEN** a blocked device makes any of those requests
- **THEN** the response is 403 and nothing changes

### Requirement: Registration attempts are limited
After 10 wrong codes from one device within 10 minutes of the first of them, the server SHALL refuse that device's registration attempts with status 429 until those 10 minutes end. The response SHALL carry `Retry-After` in seconds.

#### Scenario: Guessing
- **WHEN** an admin device sends an eleventh wrong code within 10 minutes of the first
- **THEN** the response is 429 and nothing is registered

#### Scenario: Block lifts
- **WHEN** 10 minutes have passed since the first of the wrong codes
- **THEN** the device can register again

#### Scenario: Message on the admin page
- **WHEN** a blocked admin submits the register dialog with 7 minutes left
- **THEN** the dialog says "Too many tries. Try again in 7 minutes."

#### Scenario: Another admin device
- **WHEN** one admin device is blocked
- **THEN** another admin device can still register

### Requirement: Waiting codes are limited
The system SHALL keep at most 100 devices waiting for registration and SHALL discard the oldest to make room.

#### Scenario: Flood of new devices
- **WHEN** a 101st new device asks for a code
- **THEN** it receives one, and the oldest waiting code no longer works

### Requirement: Writes must declare JSON
The server SHALL refuse a write whose content type is not JSON with status 400.

#### Scenario: Form post
- **WHEN** a write arrives with a content type other than `application/json`
- **THEN** the response is 400 and nothing changes

### Requirement: Code screen
An unregistered device SHALL see only the code screen: its code, the request to give it to the calendar admin, a note that the code is replaced every 10 minutes and a waiting indicator. It SHALL show no calendar, events, change log or menus, at any address of the page.

#### Scenario: Any address
- **WHEN** an unregistered browser opens `/`, `/changes` or `/admin`
- **THEN** the code screen shows

#### Scenario: New code on screen
- **WHEN** the code on screen expires
- **THEN** the new code replaces it without a reload and the screen notes "New code"

#### Scenario: Registered while waiting
- **WHEN** an admin registers the waiting device
- **THEN** within a few seconds the screen says "Registered as <name>. Opening the calendar." and then shows the calendar, without a reload

### Requirement: Blocked screen
A device whose name is disabled SHALL see "This device can't be used" and "The name on this device has been disabled. Ask your calendar admin to turn it back on." and nothing of the calendar.

#### Scenario: Disabled while the calendar is open
- **WHEN** the name is disabled and the open calendar makes its next request
- **THEN** the blocked screen replaces the calendar

#### Scenario: Name enabled again
- **WHEN** the name is enabled again while the blocked screen is open
- **THEN** the calendar opens without a code and without a reload

#### Scenario: Device removed
- **WHEN** an admin removes a device that has the calendar open and it makes its next request
- **THEN** the code screen shows with a new code
