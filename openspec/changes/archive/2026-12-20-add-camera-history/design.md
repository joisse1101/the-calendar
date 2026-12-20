# Design

## Context

The server is a Hono app on better-sqlite3. `/api/*` has a request limit of 120 per 60 seconds per address and a registered-device check that reads the `calendar_device` cookie. The built page is served by a fallback that answers any address outside `/api` that names no file. The Pi runs the calendar in a container as a service account named by `CALENDAR_UID` and `CALENDAR_GID`, behind nginx, which passes every path through. See proposal.md for the motivation. The design files for the look are attached to GitHub issue 16 and are the source of truth for layout and wording.

Known: the browser sends the device cookie on `<img>` and `<video>` requests to the same address, so the existing check works for footage. Assumed: the camera writes plain MP4s with `moov` at the start or the end, and the footage is an OMV shared folder on the same Pi.

## Goals / Non-Goals

**Goals:**
- Show a day's footage without any change to the database.
- Keep the calendar unable to write to the camera folder, even if the code or the file permissions are wrong.

**Non-Goals:**
- More than one feed, deleting or downloading footage, motion detection, and playing fragmented MP4s with a correct length.
- A database cache of video lengths. It is added later only if the measuring task shows the memory cache is too slow.

## Decisions

### Two JSON routes under `/api`, one file route under `/footage`
A day's items and the days-with-footage list are small JSON answers, so they sit under `/api` and keep its request limit and its device check. The file bytes sit under `/footage/<year>/<month>/<day>/<file>`, because a day of thumbnails would use up the `/api` limit of 120 requests in a minute. `/footage` gets the same device check, applied by the same middleware function, and no request limit. Alternative: keep everything under `/api` with a higher limit for the file route. Passed over because the limit is per address in memory and one path with two limits is harder to read than two paths.

The page fallback must leave `/footage` alone, so a missing file answers 404 and not the calendar page. The Vite dev server must proxy `/footage` as well as `/api`.

### The feed is read through one small module
One module in `server/src/` owns every touch of the feed folder: it builds the path from a validated year, month and day, resolves it with `realpath`, and refuses anything not inside the real feed folder. The routes call only this module. Alternative: check the path in each route. Passed over because a missed check would be a path-climbing hole.

### Name parsing is strict
A file counts only when its name matches `<prefix>_YYYYMMDDHHMMSS.(mp4|jpg)` and the stamp is a real date and time. The time is taken from the name as the camera's local time and shown as written, with no zone conversion. The item also has to match the folder's date, or it would sit on the wrong day. Alternative: use the file's modified time. Dropped in the issue because the name already carries the time.

### Video length from the MP4 header, remembered in memory
The reader walks top-level boxes by their size fields, skipping the large `mdat` box without reading it, until it reaches `moov`, then reads `mvhd` for the timescale and duration. No library is added. A duration of 0, a missing `moov` or a box that runs past the end of the file gives "unknown". A Map in the server's memory holds the length keyed by path, size and modified time, and a file modified within the last minute is never stored, so a clip still being written is read again. Reads run a few at a time, not all at once, so a busy day does not open hundreds of files together. Alternatives: a database table (survives restarts, but adds a schema change, a data-model review and upgrade notes) and a fixed bar width (drops the length). Chosen for its low cost and because it can be swapped for a table later without changing what the page sees.

### Whether the feed is configured travels in the days answer
The page learns "no feed is configured" from the days-with-footage answer, which has a state field, so no extra request is needed and the switch and marks hide together. A feed that is set but unreadable is a different, visible state with Retry. The container's `CAMERA_FEED` is set by `compose.yaml` only when `CAMERA_FEED_DIR` is set, so an empty setting leaves the feature off.

### Three layers keep the calendar from writing
The server only opens files for reading. The Docker mount is `:ro`. The `calendar` account gets an ACL (a per-user permission list) of read and enter only, set recursively and as a default so new dated folders inherit it, and is not added to the share's group, which often can write. The documentation also says how to test each layer.

### The page
A hook for the camera day reads through the project's API client, like `useEvents`, with the same loading and offline handling. The Camera view is built from the design files by translating them into the codebase's own components. Where a file cannot be built as drawn, the nearest buildable way is used and the difference is recorded in the change.

## Risks / Trade-offs

- A busy day on a spinning disk may list slowly on its first open → bounded concurrency, the memory cache and a measuring task on the real folder; a database cache only if needed.
- The memory cache empties on restart, so the first open of each day afterwards is slow again → accepted for now.
- Plain-MP4 assumption is wrong for the camera → such videos show the minimum bar, and a second reader is a later change.
- Header reads can hit a damaged file → every read is caught and gives "unknown", never an error for the whole day.
- A symlink inside the feed could point out of it → checked with `realpath`, with a test.
- The camera's time is shown without a time zone, so a clock set wrong shows wrong → shown as the file name says.
- Plain `http` means footage crosses the home network unencrypted → same as the rest of the calendar, described in the deployment page.
- Large videos through nginx → unchecked whether nginx's default buffering is good enough on the Pi; checked in the measuring task.
