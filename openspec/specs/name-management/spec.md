# name-management Specification

## Purpose
Lets the calendar's admins control the names on the calendar, which of them are admins and which devices belong to each, from an admin page.

## Requirements

### Requirement: Only admins manage
The server SHALL refuse every admin request from a device whose name is not an admin with status 403, and change nothing.

#### Scenario: Member calls an admin request
- **WHEN** a registered device without the admin right reads admin data or sends any admin change
- **THEN** the response is 403 and nothing changes

#### Scenario: Member opens the admin page
- **WHEN** a member opens `/admin`
- **THEN** the calendar shows

### Requirement: Admin link and name indicator
The calendar SHALL show the device's name as a fixed indicator labelled "This device", with no way to change it, and SHALL show the Admin link only on admin devices.

#### Scenario: Admin device
- **WHEN** an admin device shows the calendar
- **THEN** the name indicator and an "Admin" link are present

#### Scenario: Member device
- **WHEN** a member device shows the calendar
- **THEN** the name indicator is present and no "Admin" link is

### Requirement: Add a name
An admin SHALL be able to add a name, with or without the admin right. A name SHALL be trimmed, 1 to 60 characters and unique without regard to case.

#### Scenario: New name
- **WHEN** an admin adds "carol"
- **THEN** it is listed with no devices and can have a device registered to it

#### Scenario: Empty name
- **WHEN** the name is empty after trimming
- **THEN** the dialog says "Type a name." and nothing is added

#### Scenario: Taken name
- **WHEN** "Alice" is added while "alice" exists
- **THEN** the dialog says "That name already exists." and nothing is added

### Requirement: Disable and enable a name
An admin SHALL be able to disable another name after confirming, and enable it again. Disabling SHALL block every device under it from its next request; enabling SHALL restore them without a new code. No device can be registered to a disabled name.

#### Scenario: Confirm before disabling
- **WHEN** an admin chooses Disable for a name with two devices
- **THEN** a dialog titled "Disable <name>?" says "2 devices under this name will be blocked straight away. You can enable the name again later." with "Disable name" and "Cancel"

#### Scenario: Disable a name without devices
- **WHEN** the name has no devices
- **THEN** the dialog says "This name has no devices. No new device can be registered to it until you enable it again."

#### Scenario: Enable
- **WHEN** an admin enables a disabled name
- **THEN** its devices work again from their next request

### Requirement: Admin right
An admin SHALL be able to give and remove another name's admin right with a switch, taking effect from that name's next request.

#### Scenario: Give the right
- **WHEN** an admin turns on the Admin switch for "bob"
- **THEN** bob's devices can use the admin page

#### Scenario: Remove the right
- **WHEN** an admin turns it off
- **THEN** bob's next admin request is refused

### Requirement: An admin cannot lock themself out by name
The server SHALL refuse an admin's request to disable their own name or remove their own admin right, and the page SHALL offer neither.

#### Scenario: Own row
- **WHEN** an admin looks at their own name
- **THEN** it is tagged "You", has no Disable button, its Admin switch is off limits and it says "Another admin sets your access."

#### Scenario: Forged request
- **WHEN** an admin device sends either change for its own name
- **THEN** the response is 403 and nothing changes

### Requirement: Register a device
An admin SHALL register a waiting device by giving its code, a device label of 1 to 60 characters and an enabled name.

#### Scenario: Success
- **WHEN** an admin submits a valid code, the label "Kitchen tablet" and the name "bob"
- **THEN** the dialog closes, the device is listed under bob and the page says "Kitchen tablet is registered to bob."

#### Scenario: Wrong, used or expired code
- **WHEN** the code is not one a device is showing
- **THEN** the dialog says "No device is showing that code. Check the screen and try again." and nothing is registered

#### Scenario: Missing label or name
- **WHEN** the label is empty, or no name is picked
- **THEN** the dialog says "Name the device, so you can find it later." or "Pick who the device is registered to."

### Requirement: See and remove devices
The page SHALL list the devices under each name with their label and when each was last seen. An admin SHALL be able to remove any device after confirming; it then returns to the code screen.

#### Scenario: Confirm before removing
- **WHEN** an admin chooses Remove for "Old laptop"
- **THEN** a dialog titled "Remove Old laptop?" says it goes back to the security code screen and has to be registered again, with "Remove device" and "Cancel"

#### Scenario: Own device
- **WHEN** the device belongs to the admin's own name
- **THEN** the dialog adds that another admin will be needed to register it if it is in use now

#### Scenario: Disabled name
- **WHEN** a name is disabled
- **THEN** its row is tagged "Disabled" and each of its devices "Blocked"

### Requirement: Admin page layout
The admin page SHALL show names and devices with the two action buttons and the log beside them from 1024 px, and as Names, Actions and Log tabs below that, with the two dialogs as bottom sheets on a phone. It SHALL link back to the calendar.

#### Scenario: Desktop
- **WHEN** the page is shown at 1440 x 900
- **THEN** it matches the desktop admin design

#### Scenario: Tablet and phone
- **WHEN** the page is shown at 768 x 1200 or 390 x 844
- **THEN** it matches the design for that width, opening on the Names tab

### Requirement: One colour per name
A name's badge colour SHALL follow the order in which names were added and SHALL be the same on the calendar and the admin page.

#### Scenario: Same colour
- **WHEN** a name's badge shows in the header, the change list and the admin page
- **THEN** all three have the same ring colour

### Requirement: A removed device stays removed
The system SHALL keep a removed device only for the logs. It SHALL not list it, count it or let it be removed again, and it SHALL treat the browser that held it as a new device.

#### Scenario: Not listed
- **WHEN** a name has one registered device and one removed device
- **THEN** the admin page lists one device and the Disable dialog counts one

#### Scenario: Removed again
- **WHEN** an admin request removes a device that was already removed
- **THEN** the response is 404 and no log entry is stored

#### Scenario: Old browser returns
- **WHEN** the browser of a removed device asks for its state
- **THEN** it receives a new identity and the state `pending` with a code

#### Scenario: Many waiting devices
- **WHEN** so many new devices ask for a code that the oldest waiting ones are discarded
- **THEN** every removed device is kept and the logs still read the same
