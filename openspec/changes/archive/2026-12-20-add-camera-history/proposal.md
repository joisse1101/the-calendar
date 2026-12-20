## Why

People use the calendar to see what happened on a day, and the security camera already writes that day's videos and images into one dated folder. Nothing in the calendar can show them (GitHub issue 16). This adds a read-only view of that footage beside each day's events.

## What Changes

- The server reads one camera feed folder named by a new setting, `CAMERA_FEED`, laid out as `<feed>/<year>/<month>/<day>/<prefix>_YYYYMMDDHHMMSS.mp4|jpg`. It never writes to it and never reads outside it.
- New JSON routes under `/api` list a day's items and say which days in a range have footage (at most 100 days, like events). Both say when no feed is configured.
- Video and image bytes are served under a new path, `/footage/<year>/<month>/<day>/<file>`, outside `/api` so a day of thumbnails does not use up the `/api` request limit. It has the same registered-device check as `/api`, and answers range requests so a video can be scrubbed.
- An item's time comes from its file name. A video's length is read from the `mvhd` header of the MP4 (plain MP4 only) and kept in a memory cache keyed by path, size and modified time. A file still being written, or whose length cannot be read, gets the minimum 6 px bar and is not cached.
- The web page gets an Events | Camera switch in the Day view and the phone's day list, the Camera view (timeline, viewer, Previous and Next, thumbnails by hour with a filter, and the states from the issue), and a camera mark on Month and Week days that have footage. When `CAMERA_FEED` is not set, the switch and the marks are hidden.
- The Pi setup gets `CAMERA_FEED_DIR` in `.env`, mounted read-only into the container, and a guide for giving the `calendar` service account read-only access to the camera's OMV shared folder.
- Not changed: the database. There is no schema change.

## Capabilities

### New Capabilities
- `camera-feed`: what the server finds in the feed folder, how it reads times and lengths, which days have footage, how footage is served, and that it is read-only and device-checked.
- `camera-history`: the Camera view of a day in the web page: the switch, timeline, viewer, stepping, thumbnails, states, and the marks on Month and Week.

### Modified Capabilities
- `web-app-hosting`: the page fallback and "only page files are served" must also leave `/footage` alone.
- `raspberry-pi-deployment`: the setup gains the optional read-only camera feed mount and its access guide.

## Impact

- Code: `shared/` (schemas for the two JSON answers), `server/src/` (feed reader, MP4 length reader, memory cache, routes, `/footage` route, `index.ts` setting), `web/` (switch, Camera view, hook, marks, Vite proxy for `/footage`), `deploy/pi/compose.yaml` and `.env.example`.
- Security: footage is private. The path is built from a validated year, month and day, resolved to a real path and checked to be inside the feed folder, symlinks included. The Pi mount is `:ro` and the service account gets a read-only ACL, so three layers keep the calendar from writing.
- Issue 16 says files are served "like every `/api` route"; its wording needs a small edit to say `/footage`.
- Unchecked: behaviour on a real camera folder and a real Pi, including the time to list a busy day on a hard drive.

Wiki pages:
- modified: wiki/calendar-views/overview.md
- modified: wiki/calendar-views/design.md
- modified: wiki/calendar-server/overview.md
- modified: wiki/calendar-server/reference.md
- modified: wiki/calendar-server/design.md
- modified: wiki/deployment/overview.md
- modified: wiki/deployment/design.md
- modified: wiki/responsive-layout/overview.md
