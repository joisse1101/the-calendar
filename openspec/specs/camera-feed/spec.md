# camera-feed Specification

## Purpose

Lets the server offer the files of one security camera folder, read only, to registered devices: which items a day holds, which days have footage, and the files themselves.

## Requirements

### Requirement: One configured feed folder
The server SHALL read camera footage only from the folder named by the setting `CAMERA_FEED`. When the setting is empty or missing, the server SHALL report that no camera feed is configured and SHALL serve no footage.

#### Scenario: Setting missing
- **WHEN** the server runs without `CAMERA_FEED` and a client asks for a day's items
- **THEN** the answer says no feed is configured, and a footage request answers 404

#### Scenario: Setting present
- **WHEN** `CAMERA_FEED` names a readable folder
- **THEN** the day and range routes read that folder and no other

### Requirement: Items are found by file name
The server SHALL list a day's items from the folder `<feed>/<year>/<month>/<day>/`, counting a file only when its name is `<prefix>_YYYYMMDDHHMMSS.<ext>` with the extension `.mp4` or `.jpg`. An item's time SHALL come from the name, not from the file's own time. A file whose name does not match SHALL be left out of the items, the item count and the days-with-footage answer.

#### Scenario: Matching name
- **WHEN** the day folder for 20 December 2026 holds `cam_20261220065753.mp4`
- **THEN** the day lists one video at 06:57:53

#### Scenario: Other name
- **WHEN** the folder also holds `notes.txt` and `cam_2026.mp4`
- **THEN** neither is listed or counted

### Requirement: Items are ordered by time
The server SHALL order a day's items by time. Items with the same time SHALL go video first, then image, then by file name.

#### Scenario: Same time
- **WHEN** a video, an image and a second image share one time
- **THEN** the video comes first, then the two images in file-name order

### Requirement: A video's length is read from the video
The server SHALL give each video item its length in seconds, read from the header of the MP4 file. When the length cannot be read, because the file is damaged, still being written or not a plain MP4, the item SHALL still be listed with an unknown length.

#### Scenario: Readable video
- **WHEN** a plain MP4 that is 90 seconds long is listed
- **THEN** its length is 90 seconds

#### Scenario: Unreadable video
- **WHEN** a listed video has no readable header
- **THEN** it is listed with an unknown length and the day still loads

### Requirement: Lengths are remembered without rereading
The server SHALL keep each read length in memory, tied to the file's path, size and modified time, and reuse it while those stay the same. It SHALL NOT keep a length for a file modified within the last minute.

#### Scenario: Day opened twice
- **WHEN** the same day is listed twice and no file changed
- **THEN** the second listing does not read the video headers again

#### Scenario: File replaced
- **WHEN** a file keeps its name but its size or modified time changes
- **THEN** its length is read again

### Requirement: Days with footage
The server SHALL say which days in a requested range hold at least one matching item. The range SHALL be at most 100 days, and a longer range SHALL be refused with a validation error.

#### Scenario: Range with footage on two days
- **WHEN** a client asks for a month in which two days have matching files
- **THEN** exactly those two days are listed

#### Scenario: Range too long
- **WHEN** a client asks for a range of 101 days
- **THEN** the response is a validation error

### Requirement: Footage is served by file
The server SHALL serve a matching file at `/footage/<year>/<month>/<day>/<file>`, outside `/api`, and SHALL answer range requests so a video can be scrubbed. Its answers to the JSON routes SHALL be checked against schemas shared with the page.

#### Scenario: Whole file
- **WHEN** a registered device asks for an existing item's file
- **THEN** the response holds the file with the matching type

#### Scenario: Part of a video
- **WHEN** a registered device asks for a byte range of a video
- **THEN** the response is 206 with only that range

#### Scenario: Missing file
- **WHEN** a registered device asks for a file that does not exist
- **THEN** the response is 404

### Requirement: Only registered devices see footage
The server SHALL apply the same registered-device check to the camera routes and to `/footage` as to the rest of `/api`, and SHALL NOT count `/footage` requests against the `/api` request limit.

#### Scenario: Unregistered device
- **WHEN** a device that is not registered asks for a day's items or for a file
- **THEN** it is refused and no footage is returned

#### Scenario: Many thumbnails
- **WHEN** a registered device loads 150 thumbnails in a minute
- **THEN** none is refused for the request limit

### Requirement: Nothing outside the feed is read
The server SHALL build every path from a validated year, month and day and a file name, resolve it to its real location, and refuse it unless that location is inside the feed folder. A symlink pointing out of the feed SHALL NOT be followed out.

#### Scenario: Path climbing
- **WHEN** a request path tries to climb out with `..`, encoded or not
- **THEN** no file from outside the feed is returned

#### Scenario: Symlink out
- **WHEN** a file in the feed is a link to a file outside it
- **THEN** it is not listed and not served

### Requirement: The feed is never written
The server SHALL NOT create, change or delete any file or folder in the feed.

#### Scenario: Read-only mount
- **WHEN** the feed is mounted read-only and a day is listed and played
- **THEN** every request still succeeds

### Requirement: An unreadable feed is reported
When the feed folder cannot be read, the server SHALL answer the camera routes with a distinct error that the page can show, and SHALL NOT answer as if the day had no footage.

#### Scenario: Folder unreadable
- **WHEN** `CAMERA_FEED` names a folder the server cannot read and a day is requested
- **THEN** the answer is the feed-unreadable error, not an empty list

#### Scenario: Day without a folder
- **WHEN** the feed is readable but holds no folder for the day
- **THEN** the answer is an empty list
