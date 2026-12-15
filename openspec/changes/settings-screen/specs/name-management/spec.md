# Spec Delta

## MODIFIED Requirements

### Requirement: Admin link and name indicator
The calendar SHALL show the device's name as the profile control (the badge, "This device" and the name) on tablet and desktop, and as the Profile section of the Settings screen on a phone, labelled "This device". The control and the section let the person change their own name and colour as the settings-screen capability says. The Admin page SHALL be reached only from the account menu of an admin device, which has "My Account" and "Admin"; members have no such menu.

#### Scenario: Admin device
- **WHEN** an admin device opens the profile control on desktop
- **THEN** the menu offers "My Account" and "Admin"

#### Scenario: Member device
- **WHEN** a member device uses the profile control
- **THEN** Settings opens at once and "Admin" is offered nowhere

### Requirement: One colour per name
A name's badge colour SHALL be the colour stored for it and SHALL be the same on the calendar and the admin page. A name with no stored colour SHALL use a neutral colour.

#### Scenario: Same colour
- **WHEN** a name's badge shows in the header, the change list and the admin page
- **THEN** all three have the same ring colour

#### Scenario: No colour
- **WHEN** a name has no stored colour
- **THEN** its badge ring is the neutral colour
