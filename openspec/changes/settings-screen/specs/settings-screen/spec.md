# Spec Delta

## Purpose

A screen where a person changes their own name, picks their own event colour and turns dark mode on or off, reached from the profile control on every width.

## ADDED Requirements

### Requirement: Settings sections
The Settings screen SHALL have three sections in this order: Profile, Your colour and Appearance. Profile SHALL show the device's name with a badge, the labelled field "Your name" and a "Save name" button. Your colour SHALL show twelve round bubbles with no visible names. Appearance SHALL hold the "Dark mode" switch.

#### Scenario: Three sections
- **WHEN** Settings is shown
- **THEN** the headings Profile, Your colour and Appearance are present in that order, with the name field, twelve colour buttons and the Dark mode switch

### Requirement: Saving a name
The system SHALL send the typed name to the server when "Save name" is used. An empty name SHALL show the error "Type a name." without a request. A name another person holds (the server answers `name_taken`) SHALL show "Someone else has that name.". A name the server refuses as invalid SHALL show an error. A saved name SHALL show the note "Saved. Your changes now show <name>." and SHALL replace the name everywhere on the page at once. Editing the field SHALL clear the error and the note.

#### Scenario: Saved
- **WHEN** a person types "Alice B" and uses Save name and the server accepts it
- **THEN** the note "Saved. Your changes now show Alice B." shows and the profile control and the Profile section show "Alice B"

#### Scenario: Empty name
- **WHEN** the field is empty and Save name is used
- **THEN** the error "Type a name." shows and no request is sent

#### Scenario: Taken name
- **WHEN** the server answers 409 `name_taken`
- **THEN** the error "Someone else has that name." shows and the name stays as it was

#### Scenario: Unreachable server
- **WHEN** the request fails because the server cannot be reached
- **THEN** an error says the name was not saved and the field keeps what was typed

### Requirement: Choosing a colour
Each of the twelve bubbles SHALL have the colour's name as its accessible name and SHALL be a toggle button reporting whether it is chosen. The person's own colour SHALL be marked. A colour another person holds SHALL be crossed out, disabled, and say in its accessible name that someone holds it. Choosing a free colour SHALL send it to the server and mark it, and SHALL change the person's badge and events to it at once. When the server answers 409 `colour_taken`, the picker SHALL cross out the colours in `takenColours` and keep the earlier choice marked. A person with no colour SHALL see no bubble marked.

#### Scenario: Pick a free colour
- **WHEN** a person chooses teal and nobody holds it
- **THEN** teal is marked, and their badge and events are teal

#### Scenario: Taken colour crossed out
- **WHEN** another person holds amber
- **THEN** the amber bubble is disabled and crossed out and cannot be chosen

#### Scenario: Race on a colour
- **WHEN** a person chooses a colour and the server answers `colour_taken`
- **THEN** the colour is crossed out, the earlier colour stays marked and a message says the colour was just taken

#### Scenario: No colour yet
- **WHEN** the person has no colour
- **THEN** no bubble is marked, free bubbles can be chosen, and their events use a neutral colour

#### Scenario: Not by colour alone
- **WHEN** bubbles are shown
- **THEN** the chosen bubble has a ring beyond its fill, a taken one a cross line, and each has a text name for screen readers

### Requirement: Dark mode in Settings
The Appearance section SHALL hold the only dark mode control. Using it SHALL switch the theme at once and keep the choice as the theme-toggle capability says.

#### Scenario: Switch on
- **WHEN** the person turns Dark mode on
- **THEN** the page uses the dark tokens and the switch reports on

### Requirement: Phone entry
On a phone a "Settings" tab SHALL follow Changes in the tab bar. For a member it SHALL open the Settings screen on the `/settings` route. For an admin it SHALL open a menu above the tab bar with "My Account", which opens the screen, and "Admin", which opens the admin page. The Profile section SHALL show an "Admin" label, not a link, beside an admin's name.

#### Scenario: Member taps Settings
- **WHEN** a member taps the Settings tab at 390 px
- **THEN** the Settings screen shows with the Settings tab marked current

#### Scenario: Admin menu
- **WHEN** an admin taps the Settings tab
- **THEN** a menu with My Account and Admin shows, and neither screen has changed yet

#### Scenario: Admin menu choices
- **WHEN** the admin chooses My Account, or chooses Admin
- **THEN** the Settings screen shows, or the admin page shows

#### Scenario: Admin label
- **WHEN** an admin's Settings screen is shown
- **THEN** "Admin" appears beside the name as text that cannot be activated

#### Scenario: Reload
- **WHEN** the person reloads the settings route on a phone
- **THEN** the Settings screen shows

### Requirement: Tablet and desktop entry
On tablet and desktop the profile control in the header SHALL show the badge, "This device" and the name, and SHALL open Settings as a dialog with a heading "Settings", the three sections and a "Done" button that closes it. For an admin the control SHALL open a menu with "My Account" and "Admin" first. Escape and the Done button SHALL close the dialog and give focus back to the profile control.

#### Scenario: Member opens Settings
- **WHEN** a member uses the profile control at 1440 px
- **THEN** the Settings dialog opens

#### Scenario: Admin menu
- **WHEN** an admin uses the profile control
- **THEN** a menu with My Account and Admin opens; My Account opens the dialog and Admin opens the admin page

#### Scenario: Done
- **WHEN** the person uses Done
- **THEN** the dialog closes

#### Scenario: Tablet
- **WHEN** the same is done at 768 px
- **THEN** the same dialog and menu show

### Requirement: Entry points leave the header
The header SHALL have no dark mode control and no Admin button, and the phone SHALL have no "This device" strip.

#### Scenario: Header controls
- **WHEN** the calendar is shown at 1440 px
- **THEN** no "Dark mode" toggle and no "Admin" button are in the header
