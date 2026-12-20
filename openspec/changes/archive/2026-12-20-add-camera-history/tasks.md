# Tasks

## 1. Shared schemas and the feed reader

- [x] 1.1 Download the design zip from GitHub issue 16 into `.scratch/camera-history-design/` (check `.scratch/` is git-ignored first) and verify the `.dc.html` files listed in the issue are present.
- [x] 1.2 Add zod schemas to `shared/` for the day's items answer (items with kind, time, file name and length or unknown), the days-with-footage answer (with a "no feed configured" state) and the feed-unreadable error, and verify a shared test accepts good answers and rejects bad ones.
- [x] 1.3 Add the file-name parser (`<prefix>_YYYYMMDDHHMMSS.mp4|jpg`, a real date and time, matching the folder's date) and the ordering rule (time, then video before image, then name), and verify a test with matching, non-matching and same-time names passes.
- [x] 1.4 Add the MP4 length reader (walk top-level boxes, skip `mdat`, read `mvhd`) with unknown for a zero duration, a missing `moov`, a truncated or non-MP4 file, and verify a test with small generated MP4 files under `.scratch/` covers `moov` first, `moov` last, zero duration and truncation.
- [x] 1.5 Add the in-memory length cache keyed by path, size and modified time that never stores a file modified within the last minute, and verify a test shows a second listing does not reread headers and a changed file is read again.

## 2. Server routes and the footage path

- [x] 2.1 Add the feed module that reads `CAMERA_FEED`, builds a path from a validated year, month and day, resolves it with `realpath`, refuses anything outside the feed, and lists a day with bounded concurrency; verify tests for `..`, encoded `..`, a symlink pointing out, a missing day folder (empty list) and an unreadable feed (distinct error).
- [x] 2.2 Add the day-items and days-with-footage routes under `/api` (range at most 100 days, "no feed configured" when unset), validated by the shared schemas, and verify tests for each answer, the range limit and the unset state.
- [x] 2.3 Add `GET /footage/<year>/<month>/<day>/<file>` with the registered-device check and range (206) answers, outside the `/api` request limit, and verify tests for a registered device, an unregistered device, a byte range, a missing file and 150 requests in a minute not being limited.
- [x] 2.4 Keep the built-page fallback from answering `/footage` (modify the existing fallback check) and verify a test that a missing footage address answers 404 and `/changes` still returns the page.
- [x] 2.5 Read `CAMERA_FEED` in `server/src/index.ts` and pass it to the app, and verify the start-up test with and without the setting.
- [x] 2.6 Docs task: modify wiki/calendar-server/overview.md, wiki/calendar-server/reference.md (routes, setting, errors) and wiki/calendar-server/design.md (why `/footage`, the length reader, the memory cache, the three layers). Verify by running `python scripts/check_docs.py`.

## 3. The Camera view in the page

- [x] 3.1 Add the Vite proxy for `/footage` and a hook for the camera day and for the days-with-footage range through the project's API client, with the same loading and offline handling as `useEvents`, and verify hook tests for loading, loaded, no feed, feed unreadable and offline.
- [x] 3.2 Build the Events | Camera switch in the Day view and the phone's day list, hidden when no feed is configured, with Previous, Next and Today moving the camera day, and verify component tests for default Events, the switch, the hidden case and the date staying the same.
- [x] 3.3 Build the timeline (bars, dots, 6 px minimum, today's line, nearest-item press with the earlier on a tie), and verify component tests for each.
- [x] 3.4 Build the viewer, Previous and Next, the Left and Right keys, Space to play or pause, the first and last item messages and the disabled state with nothing picked, and verify component tests for each.
- [x] 3.5 Build the thumbnails by hour with the All, Videos and Images filter, and the loading, empty, feed-unreadable (with Retry) and offline states, and verify component tests for each state and for Retry reloading the day.
- [x] 3.6 Add the camera mark and the ", camera footage" button name to Month and Week, the key line, and the phone back arrow from the camera day, and verify component tests that only days with footage get the mark.
- [x] 3.7 Docs task: modify wiki/calendar-views/overview.md, wiki/calendar-views/design.md and wiki/responsive-layout/overview.md for the switch, the Camera view, the marks and the layouts. Verify by running `python scripts/check_docs.py`.

## 4. Deployment and the read-only access guide

- [x] 4.1 Add `CAMERA_FEED_DIR` to `deploy/pi/.env.example` (empty means off) and to `deploy/pi/compose.yaml` as a `:ro` mount with `CAMERA_FEED` set in the container only when it is set, and verify with `docker compose config` using a mock `.env` under `.scratch/` that the mount is read-only and that an empty value adds nothing.
- [x] 4.2 Docs task: modify wiki/deployment/overview.md with a section on giving the `calendar` service account read-only access to the camera's OMV shared folder: find the share's path under `/srv`, the `setfacl` commands for read and enter plus the default ACL, the OMV Shared Folders ACL screen, parent folders needing enter permission, not adding `calendar` to the share's group, leaving the camera's own account alone, setting `CAMERA_FEED_DIR`, restarting, and the checks (`sudo -u calendar touch` fails, a write inside the container fails with "read-only file system", the camera can still write). Modify wiki/deployment/design.md with why three layers. Mark what is checked and unchecked on a real Pi. Verify by running `python scripts/check_docs.py`.

## 5. Integration checks

- [x] 5.1 Run the server on a mock feed under `.scratch/` with matching and non-matching files, a symlink out and a read-only copy, open the page, and verify the switch, timeline, stepping, filter and each state against the design files at 1440, 768 and 390 px.
- [x] 5.2 Run the `ui-reviewer` agent against the files in `.scratch/camera-history-design/` and verify each finding is fixed or the deviation is recorded in the change.
- [x] 5.3 Time a day's listing on a copy of a real camera day's file names and sizes if available, record the result in the change, and decide whether a database cache is needed; verify the number and decision are written down.
- [x] 5.4 Run `npm run build` and `npm test` over all packages and verify both exit 0.

## Workflow follow-up

- Edit the wording of GitHub issue 16 so the files are served at `/footage`, still device-checked.
- Delete `.scratch/camera-history-design/` once the change is merged.
- Archive the change after the project's review requirements are satisfied.
