# Calendar server

The calendar server stores events in one SQLite file and offers them to the web screens as a JSON API. It can also serve the built web page itself. Only a browser that an admin has registered can read or change events, and each registered device can change every event. This page says what the server does and how to run and test it.

| I want to | Do this |
| --- | --- |
| Start the server and the web dev server together | Run `npm run dev` from the repo root |
| Build every package | Run `npm run build` |
| Run all tests | Run `npm test` |
| Run the tests of one file | Run `npm test -- server/src/events.test.ts` |
| Run one test by name | Run `npm test -- server/src/events.test.ts -t "stale"` |
| Run the built app without the Vite dev server | Run `npm run build`, then start the server with `WEB_DIR`, see [Serve the built page](#serve-the-built-page) |
| Look up an endpoint, a field or an error code | Read the [reference](reference.md) |
| Change the port or the database file | Set `PORT` or `DATABASE_FILE`, see the [reference](reference.md#environment-variables) |
| Show a camera's saved videos and pictures | Set `CAMERA_FEED`, see [The camera feed](#the-camera-feed) |
| Understand why it is built this way | Read the [design](design.md) |

## What the server does

The server lets a client list the events that overlap a date range of up to 100 days, read one event, add one, edit one and delete one. It also keeps a change log: each add, edit and delete writes one row that says who did it, what happened and to which event. The log row is written in the same database transaction as the change, so an event never changes without its log row.

An event has a start and may have an end. An all-day event can end on a later day, so it covers several days, and a timed event ends on the day it starts. Every create and edit sends the end, or `null` for none, and the time zone it was written in. The [reference](reference.md#start-end-and-time-zone) has the rules.

An event may repeat every few days, weeks, months or years. A repeating event is called a series, and each date it gives is an occurrence. The server stores a series once and lists each occurrence in the range asked for. A change or a delete of a series says whether it is for one occurrence, for that one and the following ones, or for all. The [reference](reference.md#repeating-events) has the rules. The web page has no control for making a series yet, so one is made through the API.

Each event is for Everyone or for chosen names, and every create and edit has to say which in a `people` list. The [reference](reference.md#who-an-event-is-for) says which lists the server accepts.

Two people may edit the same event at once. Each event carries a `version` number that goes up by one with every edit, and a series has one version for all its occurrences. An edit or delete must name the version the client last saw, and when that is not the current version the server answers 409 with the current event instead of overwriting it. The server never applies last-write-wins, which means the later save simply replacing the earlier one.

## Who can use it

The server knows a browser by a cookie it sets itself. A browser it does not know yet gets a 6-character security code, and an admin registers it under a name by giving that code. Until then the server answers every other API request with 401, and it answers 403 to a device whose name an admin has disabled. The name of the device is what the change log records.

Admins use their own requests under `/api/admin` to add names, disable and enable them, give and remove the admin right, and register and remove devices. Each of those actions is written to an admin log. The [reference](reference.md#devices-and-the-device-check) has the details.

## The camera feed

When `CAMERA_FEED` names a folder, the server lists a camera's saved videos and pictures for a day, says which days of a range hold any, and sends the files themselves. The folder is laid out as `<year>/<month>/<day>/` and holds files such as `cam_20261220065753.mp4` and `cam_20261220065753.jpg`, where the number is the local date and time. Without `CAMERA_FEED` the camera is off: the two list requests answer `{ "state": "off" }` and every file request answers 404. The server only reads the feed and never writes to it.

The lists are under `/api/camera`, and the files are under `/footage`, outside `/api`, so that a day of thumbnails does not use up the request limit. A device must still be registered to read either. A video's length is read from the file's own header and is unknown for a file that is damaged, still being written or fragmented (see the [design](design.md#the-camera-feed)). The [reference](reference.md#camera-feed) has the routes and the answers.

Unchecked: the feed was not tried on a real camera folder or on a Raspberry Pi. Unchecked: the time to list a busy day on a hard drive was not measured.

## Limits

The server also limits each client address to 120 requests per 60 seconds, so one visitor cannot flood the calendar. The [reference](reference.md#rate-limit) has the details.

## Run it

Install once with `npm install` from the repo root, which installs all three packages (`shared`, `server` and `web`) through npm workspaces. Then run `npm run dev`. The server listens on port 3000 and the Vite dev server forwards its `/api` requests to it.

The database file is created on the first start, together with its folder. Without `DATABASE_FILE` it is `data/calendar.db` under the folder you started the server from. <!-- docs-check: ignore -->

## Serve the built page

An installed calendar needs no development tools, because one server delivers both the page and the API on the same port. Build every package with `npm run build`, then start the server from the repo root with `WEB_DIR` naming the built page. In a POSIX shell:

```sh
WEB_DIR=web/dist node server/dist/index.js
```

Open `http://localhost:3000`. The server refuses to start when the folder holds no `index.html`. Without `WEB_DIR` it serves only the API, and `/` answers 404. The [reference](reference.md#page-files) says which address gets which answer.

## Test it

`npm test` runs Vitest once over all packages. It needs the `shared` package built first, so on a fresh checkout run `npm run build` once. The server tests use an in-memory database, and most call the app without opening a port. The tests of the page files write a mock web folder under `.scratch/` and remove it afterwards, and a few of them open a local port. Rate-limit tests use a fake clock.

## Checked and unchecked

Checked against the code: the commands in the table, the defaults and the behavior described above. The device and admin behavior is checked by the server tests and was not tried against a running server. Serving the built page was run on Windows before the device check existed, where `/` and `/changes` showed the calendar and adding an event worked. Unchecked: serving the built page on Linux was not tried. Unchecked: running `npm run dev` end to end on a fresh machine was not repeated while writing this page.
