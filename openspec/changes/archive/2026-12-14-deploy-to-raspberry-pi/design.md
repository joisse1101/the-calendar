# Design

## Context

See proposal.md for the motivation. What shapes the approach:

- `server/src/app.ts` has `/api` routes only. In development Vite serves the page and forwards `/api`.
- The page has the routes `/` and `/changes`, handled in the browser.
- The server already reads `DATABASE_FILE`, `PORT` and `TRUSTED_PROXY`.
- The Pi is `aarch64`. OMV's own nginx holds port 80, and OMV rewrites its configuration.
- The router is in access point mode behind a modem that cannot be configured.
- The owner tested that extra `.local` names announced with `avahi-publish` resolve on their devices.
- `.local` lookups stay on the local network, so they do not cross Tailscale.
- The repository is public, so no real host name, address or account name goes into tracked files.

## Goals / Non-Goals

**Goals:**

- One publish action gives a tested ARM image and the matching setup files.
- Installing and updating the Pi takes a few copyable commands.
- Adding another app on the Pi later means one more name and one more nginx block.

**Non-Goals:**

- HTTPS, sign-in, public access, automatic updates and backups.
- Scripted changes to OMV or to the Tailscale account.

## Decisions

### Server serves the page

`createApp` takes an optional web folder; `index.ts` passes `WEB_DIR`. The Hono Node adapter's `serveStatic` delivers the files, mounted after the `/api` routes. A GET that names no file gets `index.html`, except under `/api` and `/assets`. Without `WEB_DIR` nothing changes, so development and the existing tests are untouched.

Alternative: nginx serves the files. Rejected because the page and API would then be two things to version together.

### Container image, not a zip

A multi-stage `Dockerfile` builds all workspaces, then copies the built output and runtime dependencies into `node:24-bookworm-slim`, run as the unprivileged `node` user. The image fixes the Node version and makes going back one setting.

Alternative: a zip run by systemd. Rejected because the owner would maintain Node and a swap script.

### Built natively on an ARM runner

`release.yml` runs on `ubuntu-24.04-arm`, free for public repositories, so the image that is checked is the one the Pi runs. Emulated builds on x86 are slower and test less.

On a pull request it runs `npm ci`, `npm run build`, `npm test`, builds the image and starts the whole compose setup with a stand-in on port 8080, then checks by `Host` header. On a published release it then pushes to `ghcr.io/<owner>/<repo>` with the release tag, moves `latest` unless it is a pre-release, and uploads `calendar-pi-<tag>.tar.gz` with `gh release upload`.

Releases are tags on `main`; there is no long-lived release branch.

### nginx on the host network

`deploy/pi/compose.yaml` runs three services (the third is the DNS server below):

- `nginx` with `network_mode: host`, listening on port 80. It sees each device's real address and reaches OMV at `127.0.0.1:8080`.
- `calendar`, published as `127.0.0.1:3000` only, with `TRUSTED_PROXY=true`, `init: true` (so it stops promptly) and `restart: unless-stopped`.

nginx has one block for `calendar.local calendar.home.arpa`, one for `omv.local omv.home.arpa`, and a default block that returns 444 (close without a response) for every other name. It sets `X-Forwarded-For` to `$remote_addr`, replacing what the client sent, because the server trusts the first entry.

Alternatives: a Docker network for nginx, rejected because reaching OMV and keeping client addresses gets harder. Editing OMV's nginx, rejected because OMV overwrites it.

A later app publishes on its own `127.0.0.1` port and gets one `server` block, one alias unit and one DNS entry.

### Extra names with avahi

A systemd template unit, `avahi-alias@<name>.service`, runs a small script that finds the Pi's home-network address and runs `avahi-publish -a -R <name>.local <address>`, restarting if it stops. The address is read at start, so a change needs a restart of the unit.

Alternatives: a DNS server for the home network, rejected because the router cannot hand it out; DuckDNS, rejected by the owner.

### Tailscale names with CoreDNS and split DNS

A `coredns` service on the host network listens only on the Pi's Tailscale address (`TAILSCALE_ADDRESS` in `.env`) and answers the two `.home.arpa` names with that address. In the Tailscale admin page, the same address is added as the nameserver for `home.arpa` only, which is called split DNS. CoreDNS has an official ARM image and takes the names in a few lines.

```
no Tailscale, at home   calendar.local      (avahi)    --+
Tailscale on, anywhere  calendar.home.arpa  (CoreDNS)  --+--> nginx :80 --> calendar
```

Alternatives: dnsmasq, rejected because it has no official image; the Tailscale name, rejected because only the listed names are to work.

### Settings and data on the Pi

The bundle holds `.env.example`, which the owner copies to `.env` once, so unpacking a newer bundle never overwrites settings. It sets the Tailscale address, the image name (filled in by the workflow), `CALENDAR_VERSION` (default `latest`) the user and group id of the service account (no default) and the data folder (default `./data`), owned by that account. An update is `docker compose pull` then `docker compose up -d`.

The calendar runs as a service account that cannot sign in, set through `user:` in `compose.yaml`. Alternative: the image's `node` user, rejected because its id, 1000, is usually the first person account on the Pi.

## Risks / Trade-offs

- [The lockfile was made on Windows and may miss Linux ARM packages] → the pull-request build on ARM shows it before any release.
- [npm may try to compile `better-sqlite3` although it ships an ARM binary] → the image has no compiler, so the build shows it; skip install scripts for the runtime install if needed.
- [A new image package on GitHub may be private] → the setup guide has a step to make it public.
- [OMV could be locked out by the port change] → move OMV first and confirm `:8080` works before starting nginx.
- [The Pi's address changes] → reserve it, or restart the alias units.
- [`.local` fails on some devices] → a device with Tailscale uses `calendar.home.arpa`; others have no fallback, by choice.
- [Tailscale is not up when CoreDNS starts] → the service restarts until it can listen.
- [OMV's port 8080 still answers any name or address] → accepted; it is OMV itself, not nginx, and is the way back in if nginx fails.
- [Anyone on the home network can change events] → accepted; the calendar has no sign-in.
- [An older release may meet a newer database] → the guide says to back up before updating and restore when going back across a schema change.

## Migration Plan

1. Merge, then publish the first release.
2. On the Pi: install Docker and `avahi-utils`, unpack the bundle, create the service account, `.env` and the data folder.
3. Move OMV to port 8080 and confirm it opens.
4. Start the compose setup, enable the two alias units, then add the split DNS setting in Tailscale.
5. Check all four names, then reboot and check again.

Rollback: stop the compose setup, disable the alias units and set OMV back to port 80.
