# camera-history Specification

## Purpose

Lets a person look at the camera's footage for a calendar day from the calendar page: switch from events to camera, see the day on a timeline, play or view one item and step through the day.

## Requirements

### Requirement: Events | Camera switch
The Day view and the phone's selected-day list SHALL show an Events | Camera switch. Events SHALL be the default. The switch SHALL keep its place and size, and the date SHALL stay the same, so Previous, Next and Today also move the camera day.

#### Scenario: Open the camera for the day
- **WHEN** a user chooses Camera in the Day view of 20 December
- **THEN** the camera day for 20 December opens

#### Scenario: Change day while on Camera
- **WHEN** a user presses Next day while Camera is shown
- **THEN** the camera day of the next date is shown

### Requirement: No camera, no switch
When no camera feed is configured, the page SHALL NOT show the switch or any camera mark.

#### Scenario: Feed not configured
- **WHEN** the server says no feed is configured
- **THEN** the Day view shows events only and Month and Week show no camera marks

### Requirement: Camera marks on Month and Week
Month and Week SHALL show a small camera mark on days that have footage and on no other day. The date button's name SHALL end with ", camera footage" for those days. The pages SHALL explain the mark in a key line.

#### Scenario: Day with footage
- **WHEN** the month holds footage on the 20th only
- **THEN** only the 20th shows the mark and its button name says ", camera footage"

### Requirement: Camera timeline
The Camera view SHALL show a timeline from 00:00 to 24:00 with each video as a bar and each image as a dot. A bar SHALL start at the item's time and run for the video's length, at least 6 px wide, and a video of unknown length SHALL get that minimum. On today only, a line SHALL mark the current time. Pressing the timeline SHALL pick the nearest item, and the earlier one on a tie.

#### Scenario: Items drawn
- **WHEN** a day holds a video at 06:57:53 and an image at 08:00:00
- **THEN** the timeline shows a bar at 06:57:53 and a dot at 08:00:00

#### Scenario: Equal distance
- **WHEN** a press falls exactly between two items
- **THEN** the earlier item is picked

### Requirement: Viewer
The Camera view SHALL show a viewer that plays the picked video or shows the picked image. Space SHALL play or pause a picked video.

#### Scenario: Video picked
- **WHEN** a user picks a video
- **THEN** the viewer shows a player for it and Space toggles playing

#### Scenario: Nothing picked
- **WHEN** the Camera view opens
- **THEN** no item is picked and the viewer shows a placeholder

### Requirement: Stepping through the day
Previous and Next, and the Left and Right keys, SHALL step through the day's items in time order. They SHALL stop at the first and last item, saying "That is the first item of the day" or "That is the last item of the day", and SHALL NOT move to another day. With nothing picked, both SHALL be disabled.

#### Scenario: At the last item
- **WHEN** the last item is picked and the user presses Next
- **THEN** the item stays and the message says "That is the last item of the day"

#### Scenario: Nothing picked
- **WHEN** no item is picked
- **THEN** Previous and Next are disabled

### Requirement: Thumbnails by hour
The Camera view SHALL list the day's items as thumbnails grouped by hour, with an All, Videos and Images filter. Choosing a thumbnail SHALL pick that item.

#### Scenario: Filter videos
- **WHEN** a user chooses Videos
- **THEN** only videos are listed and images are hidden from the list

### Requirement: Camera states
The Camera view SHALL show a distinct state for loading, no footage, the feed folder unreadable with a Retry button, and the server unreachable. Retry SHALL reload the day, and the day arrows SHALL keep working in the empty, error and offline states.

#### Scenario: Feed unreadable
- **WHEN** the server answers that the feed folder cannot be read
- **THEN** the page says so and shows Retry, and Retry asks again

#### Scenario: No footage
- **WHEN** a day has no items
- **THEN** the page shows an empty message and an empty timeline

#### Scenario: Server unreachable
- **WHEN** the server cannot be reached
- **THEN** the offline state shows over the camera day, as it does for events

### Requirement: Layouts
The Camera view SHALL follow the design files for the desktop (1440 px), tablet (768 px) and phone (390 by 844 px) layouts, with the phone's back arrow returning from the camera day.

#### Scenario: Phone width
- **WHEN** the page is 390 px wide
- **THEN** the timeline, viewer and thumbnails are stacked and every control is reachable
