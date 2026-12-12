# Proposal

## Why

The calendar runs only as a development setup, where a second program serves the web page. It needs to run on a 64-bit Raspberry Pi that already runs OpenMediaVault (OMV, a storage server with its own web admin page), reachable by name from home devices and, through Tailscale, from the owner's devices elsewhere.

## What Changes

- The calendar server serves the built web page and the API on one port.
- Publishing a GitHub Release builds a Linux ARM 64-bit container image and attaches a bundle of Pi setup files to the release. Pull requests build and smoke-test the same image without publishing it.
- The Pi runs the calendar and an nginx reverse proxy with Docker Compose, with the database in a folder on the Pi.
- The Pi announces `calendar.local` and `omv.local` on the home network.
- For Tailscale devices, at home or away, a small DNS server on the Pi (CoreDNS) answers `calendar.home.arpa` and `omv.home.arpa`, and a Tailscale setting tells devices to ask it.
- nginx picks the app by name and drops any other name, including the Pi's own name and its bare address.
- **BREAKING** (on the Pi only): the OMV admin page moves from port 80 to port 8080.
- Updates are applied by hand on the Pi.

Out of scope: sign-in, HTTPS, public internet access, DNS for devices without Tailscale, router or modem changes, automatic updates and automatic backups.

## Capabilities

### New Capabilities

- `web-app-hosting`: the running server delivers the web page and the API from one address.
- `raspberry-pi-deployment`: what a release publishes, and how the installed calendar is reached, updated and kept.

### Modified Capabilities

None. The request limit stays "120 per client address"; the deployment keeps it true behind the proxy.

## Impact

- Server: `server/src/app.ts`, `server/src/index.ts` and their tests; a new `WEB_DIR` environment variable. Development with `npm run dev` is unchanged.
- New files: a `Dockerfile`, `.dockerignore`, `.gitattributes`, `deploy/pi/` and `.github/workflows/release.yml`.
- External: GitHub Actions ARM runners and the GitHub container registry; on the Pi, Docker, the `avahi-utils` package and the nginx and CoreDNS images; in the Tailscale admin page, one DNS setting.

Wiki pages:

- added wiki/deployment/overview.md
- added wiki/deployment/design.md
- modified wiki/calendar-server/overview.md
- modified wiki/calendar-server/reference.md
- modified wiki/calendar-server/design.md
- modified wiki/Home.md
- modified wiki/_Sidebar.md
- modified CLAUDE.md
