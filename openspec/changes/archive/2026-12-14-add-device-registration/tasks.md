# Tasks

The design files referred to below are in `.scratch/issue-design/`. If that folder is missing, unzip the attachment of GitHub issue 4 into it. Page screenshots and test databases go under `.scratch/`.

## 1. Server: devices, names and access

- [x] 1.1 Add migration step 2 (`names`, `devices`, `admin_log`, as design.md describes) in `server/src/db.ts`; verify `server/src/db.test.ts` covers an upgrade from a step 1 database with events and log rows left unchanged (result: db.test.ts 11 passed, upgrade keeps events and log rows)
- [x] 1.2 Add the session, name, device, admin log and admin request schemas and the new error codes to `shared/src/index.ts`, and remove `editor` from the event request schemas; verify `npm run build -w @calendar/shared` passes and a parsed event body drops a sent `editor` (result: shared build passes, shared tests 10 passed)
- [x] 1.3 Add `server/src/devices.ts` (token, code, state, 10 minute expiry, cap of 100 waiting, last seen); verify its tests cover each scenario of the Device identity, Device state, Security code and Waiting codes requirements with a fixed clock (result: devices.test.ts 16 passed, fixed clock)
- [x] 1.4 Add the device middleware, `POST /api/device/session`, the JSON content type check and take the editor from the device in `server/src/app.ts` and `events.ts`; verify app tests show 401 and 403 with no data on every event and change-log route, and the existing event tests pass with a registered test device (result: server and shared 162 passed, 401/403 with no data)
- [x] 1.5 Add `server/src/names.ts` and the `/api/admin` routes, with the log row in the same transaction and the limit of 10 wrong codes in 10 minutes with `Retry-After`; verify tests cover every scenario of `name-management` that the server decides and of `admin-log`, including a member refused on each admin route (result: server and shared 214 passed, member refused on each admin route)
- [x] 1.6 Docs task: modified wiki/calendar-server/overview.md, modified wiki/calendar-server/reference.md, modified wiki/calendar-server/design.md (endpoints, error codes, tables, the device check, editor name). Verify: `python scripts/check_docs.py` passes (result: check_docs.py passed)

## 2. Web: code screen and fixed name

- [x] 2.1 Add the session calls to `web/src/api/client.ts`, stop sending `editor`, report 401 and 403 device errors, and give `mockServer.ts` devices, names and admin routes; verify client and mock server tests cover each state and error code (result: web/src/api tests 34 passed)
- [x] 2.2 Add the session provider and the waiting, "New code", "Registered as" and blocked screens as `device-code-desktop.html`, `device-code-phone.html` and `device-states.html` show them; verify tests with fake timers cover the five cases of `device-states.html` (result: session and style tests 130 passed, five device-states cases with fake timers)
- [x] 2.3 Replace the picker with the fixed name indicator and Admin link in the shell, event form and delete dialog, take the change list lede from the design, colour badges by name order, and delete `EditorPicker`, `lib/editor.ts` and the fixed people list; verify tests cover admin and member at all three widths and `npm run build` passes (result: build exit 0, npm test 650 passed, admin and member at three widths)
- [x] 2.4 Docs task: added wiki/device-access/overview.md, added wiki/device-access/design.md (list both in wiki/_Sidebar.md, link the folder from wiki/Home.md and add its row to the routing table in CLAUDE.md), modified wiki/calendar-views/overview.md, modified wiki/calendar-views/design.md, modified wiki/change-log/overview.md, modified wiki/change-log/design.md, modified wiki/ui-design/overview.md, modified CLAUDE.md (no longer no sign-in or permissions). Verify: `python scripts/check_docs.py` passes (result: check_docs.py passed)

## 3. Web: admin page

- [x] 3.1 Add the `/admin` route and the desktop admin page with names, devices, action buttons and log as `admin-desktop.html` shows; verify tests cover a member being sent to the calendar, the own-row limits, disabled and blocked tags and the empty log (result: npm test 703 passed, build exit 0; member redirect, own row, tags and empty log covered)
- [x] 3.2 Add the register and add-name dialogs, the disable and remove confirmations and the admin switch; show "Too many tries. Try again in N minutes." on a 429 from registering; verify tests cover each success message and error text in `name-management` and that message (result: npm test 703 passed; success messages, error texts and the too-many-tries message covered)
- [x] 3.3 Add the tablet and phone layouts with the Names, Actions and Log tabs and bottom sheets as `admin-tablet.html` and `admin-phone.html` show; verify layout tests cover all three widths and the existing style, contrast and touch target tests pass (result: npm test 703 passed, layout tests at 1440, 768 and 390 px)
- [x] 3.4 Docs task: modified wiki/device-access/overview.md (using the admin page, and how the wrong-code block lifts or is cleared by a restart), modified wiki/responsive-layout/overview.md, modified wiki/responsive-layout/design.md (admin route, name indicator, who sees what). Verify: `python scripts/check_docs.py` passes (result: check_docs.py passed)

## 4. Deployment

- [x] 4.1 Docs task: added wiki/deployment/adding-an-admin.md (install `sqlite3`, the SQL for the first admin, promotion and lockout, checking the result, a development machine, one registration per address) and list it in wiki/_Sidebar.md and wiki/Home.md. Add a test that runs the page's SQL against a migrated in-memory database and then gets `registered` with admin right for the waiting device. Verify: `python scripts/check_docs.py` passes and the test exists (result: addingAnAdmin test 4 passed, check_docs.py passed)
- [x] 4.2 Make `scripts/smoke_pi.sh` check that an unregistered request gets 401, register a test device with the wiki page's SQL and use it for the later requests, and have `.github/workflows/release.yml` install `sqlite3` if missing; verify with `bash -n scripts/smoke_pi.sh`, and by running the check if Docker is available, otherwise record that only the pull request run checks it (result: bash -n exit 0; Docker daemon not running, so only the pull request run checks the start-up script)
- [x] 4.3 Docs task: modified wiki/deployment/overview.md (no longer no sign-in, the first admin step in First install and Update, rollback reopens the calendar), modified wiki/deployment/design.md. Verify: `python scripts/check_docs.py` passes (result: check_docs.py passed, npm test 707 passed)

## 5. Final checks

- [x] 5.1 Run `npm run build` and `npm test`; verify both exit 0 (result: npm run build exit 0, npm test 51 files and 711 tests passed)
- [x] 5.2 With the app running on mock data, run the `ui-reviewer` agent against every design file at the width the issue gives for it, including `?admin=false` compared with a member device and `?state=blocked`; verify each artboard passes or its deviation is recorded in the change (result: ui-reviewer: 33 checks, 25 match; the two differences from this change fixed (build exit 0, 717 tests passed), the rest recorded in design.md; the fix was not looked at in a browser)

## Workflow follow-up

- When archiving, edit the Purpose of `event-api`, `recent-changes` and `request-rate-limit`, which speak of access without sign-in, and remove the `editor-name` spec folder if the archive leaves it empty.
- After the release, add the first admin on the Pi with the wiki page.
