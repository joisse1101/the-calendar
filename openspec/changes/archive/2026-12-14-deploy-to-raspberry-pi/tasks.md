# Tasks

## 1. Server serves the web page

- [x] 1.1 Add an optional web folder to `createApp` and `WEB_DIR` to `server/src/index.ts`, serving files, the page fallback and the exceptions for `/api` and `/assets`. Add tests with a mock web folder under `.scratch/` or an in-test temp folder for every scenario of `web-app-hosting`, including path climbing. Verify: `npm test` passes. (result: npm test -> 45 files, 518 passed; npm run build -> exit 0)
- [x] 1.2 Check the built app end to end: `npm run build`, start `server/dist/index.js` with `WEB_DIR=web/dist` and a database under `.scratch/`, then load `/` and `/changes`. Verify: both show the calendar and adding an event works. (result: built server on port 3111 -> / and /changes 200 and showed the calendar in headless Edge, asset 200, event added by API and by the form)
- [x] 1.3 Docs task: modified wiki/calendar-server/overview.md, modified wiki/calendar-server/reference.md, modified wiki/calendar-server/design.md (`WEB_DIR` and serving the page). Verify: `python scripts/check_docs.py` passes. (result: python scripts/check_docs.py -> docs check passed)

## 2. Image and Pi setup files

- [x] 2.1 Add `Dockerfile` and `.dockerignore` as in design.md. Verify: `docker build` succeeds with no compiler installed, and the container serves `/` and `/api/change-log` with a database in a folder under `.scratch/`. (result: docker build -> exit 0 on amd64 and emulated linux/arm64, no compiler in either; GET / and /api/change-log -> 200, POST /api/events -> 201)
- [x] 2.2 Add `deploy/pi/`: `compose.yaml` (calendar, nginx, coredns), `nginx.conf` with the four names and a default that returns 444, `Corefile` and `.env.example` with placeholder values. Verify: `docker compose config` succeeds, `nginx -t` in the nginx image accepts the file, and CoreDNS started on a loopback address answers both `.home.arpa` names and no other. (result: docker compose config -> exit 0; nginx -t -> successful; CoreDNS on 127.0.0.2 -> both names answered, others NXDOMAIN or REFUSED; compose with an 8080 stand-in -> four names served, others closed, limit held against a forged header)
- [x] 2.3 Add the alias script and `avahi-alias@.service` under `deploy/pi/`, and `.gitattributes` keeping the Pi files and shell scripts in LF line endings. Verify: `bash -n` passes on the script, and with stubbed `ip` and `avahi-publish` it publishes `<name>.local` with the stubbed address. (result: bash -n -> exit 0; stubbed run -> publishes calendar.local with the stubbed address, exit 1 when there is none)
- [x] 2.4 Run the calendar as a service account: `CALENDAR_UID` and `CALENDAR_GID` in `.env`, `user:` in `compose.yaml`, the account step in wiki/deployment/overview.md and the reason in wiki/deployment/design.md. Verify: the start-up check passes with an id other than 1000 and finds the database owned by it, and `python scripts/check_docs.py` passes. (result: smoke_pi.sh with id 990 -> all checks passed, database owned by 990; docker compose config without ids -> exit 1 naming CALENDAR_UID; python scripts/check_docs.py -> docs check passed)

## 3. Release workflow

- [x] 3.1 Add `.github/workflows/release.yml` with the pull-request checks: install, build, test, ARM image, compose start with a stand-in on port 8080. By `Host` header the check covers all four names, that another name gets no response, and a forged `X-Forwarded-For`; it also asks CoreDNS for both `.home.arpa` names. Verify: the steps' commands pass locally where the platform allows; the real run is in 4.1. (result: smoke_pi.sh -> all checks passed with amd64 and emulated arm64 images, exit 1 on a broken nginx.conf; actionlint and shellcheck -> exit 0; not run on GitHub)
- [x] 3.2 Add the release-only steps: push the image with the release tag, move `latest` unless pre-release, and upload the bundle with the image name filled in. Verify: the publish steps run only on a published release and after the checks, and the bundle command run locally gives an archive holding every file in `deploy/pi/`. (result: bundle_pi.sh with a mock image and tag -> archive holds all six deploy/pi files; publish job is release-only and after checks; publishing not run)
- [x] 3.3 Docs task: added wiki/deployment/overview.md (first install, OMV port, aliases, the Tailscale split DNS setting, the four names, making the image public, updating, going back, backup and restore, adding another app, placeholders only), added wiki/deployment/design.md, modified wiki/Home.md, modified wiki/_Sidebar.md, modified CLAUDE.md (routing row and current state). Verify: `python scripts/check_docs.py` passes. (result: python scripts/check_docs.py -> docs check passed; guide steps not run on a Pi)

## 4. Final checks

- [x] 4.1 Run the whole test suite with `npm test` and `npm run build`. Verify: both exit 0. The ARM build and compose check run on the pull request, so report them as not run until it exists. (result: npm run build -> exit 0; npm test -> 45 files, 518 passed; python scripts/check_docs.py -> docs check passed; ARM build and compose check on a pull request -> not run, no pull request yet)

## Workflow follow-up

- Confirm the pull-request run of `release.yml` passes on the ARM runner.
- Merge, publish the first release and follow wiki/deployment/overview.md on the Pi.
- On the Pi, check all four names, a reboot and an update.
