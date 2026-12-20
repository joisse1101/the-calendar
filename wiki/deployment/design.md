# Deployment design

## Current design

This section says how a release reaches the Raspberry Pi and why it is built this way. For the steps to install and update, see the [overview](overview.md).

### Image

The `Dockerfile` builds all workspaces and copies the built output and the packages the server needs into a Node image, run as the unprivileged `node` user. An image fixes the Node version and makes going back one setting. A zip run by the system's service manager was passed over because the owner would then maintain Node and a script that swaps versions. No stage installs a compiler: `better-sqlite3` ships ready-made binaries, so both installs skip install scripts.

### Release workflow

`.github/workflows/release.yml` runs on pull requests and on published releases, on an ARM 64-bit runner, so the image that is checked is the one the Pi runs. Building ARM on another processor by emulation was passed over because it is slower and tests less.

The work is split into two jobs, so that the code being built and tested never holds the right to publish. The `check` job installs, builds, tests, builds the image and runs the start-up check, with read-only access to the repository. It installs `dig` and `sqlite3`, which the check uses, when the runner lacks them. The `publish` job runs only for a release and only after `check` passes, and it alone may write packages and release files.

`publish` does not build again. `check` saves the image to a file that `publish` loads, so what is published is what was checked. It then packs the bundle, pushes the image under the release tag, moves `latest` unless the release is a pre-release, and attaches the bundle. The bundle is packed first, so that a fault in it publishes nothing.

The bundle is made by `scripts/bundle_pi.sh`: every file in `deploy/pi/`, with the image name written into the copy of `.env.example`. The image name is the repository's name in lower case, as the registry requires.

### Start-up check

`scripts/smoke_pi.sh` starts the real `compose.yaml`, `nginx.conf` and `Corefile` with the built image, adds a stand-in for OMV on port 8080, and uses a loopback address in place of the Pi's Tailscale address. It checks the four names by the name sent with each request, that other names and a request with none are closed, that adding an event works, and that the name server answers.

The calendar refuses an unregistered device, so the check first expects that refusal and then registers itself. It asks for a code, runs the SQL that it reads from [Adding an admin](adding-an-admin.md#the-script) with its own values, and sends the device's cookie with every later request. Reading the SQL from the page means the check fails when the page no longer works against the released image. The cookie is sent by hand, because `curl` would not carry one from `calendar.local` to `calendar.home.arpa`. `sqlite3` runs as `root`, as on the Pi, so the check also needs root or `sudo`.

It acts as several network addresses by sending from different loopback addresses, which shows that forged `X-Forwarded-For` headers do not change who is counted and that one device's limit does not stop another. It always takes the containers down.

It is a script rather than workflow steps so that it can also run on a developer's Linux machine:

```sh
docker build --tag calendar:check .
bash scripts/smoke_pi.sh calendar check
```

The machine needs `curl`, `dig`, `sqlite3`, root or `sudo`, and ports 80, 3000 and 8080 free. On Docker Desktop, containers that use the host's network run inside its virtual machine, so run the script from a container that shares that network.

### Services on the Pi

`deploy/pi/compose.yaml` runs three services:

- `calendar`, reachable only from the Pi itself on port 3000.
- `nginx`, the proxy on port 80, which picks the app by name.
- `coredns`, a small name server for Tailscale devices.

`nginx` uses the host's network, so it sees each device's real address and reaches OMV on the Pi's port 8080. It replaces any `X-Forwarded-For` a device sends with that address, and the calendar trusts the header only because nothing but `nginx` can reach it. Otherwise all devices would share one request limit, or a device could choose the address it is counted under. A separate Docker network for `nginx` was passed over because reaching OMV and keeping the addresses is harder, and editing OMV's own proxy because OMV overwrites it.

Any name not listed, or no name, is closed without a response, so the Pi's own name and address show nothing.

### Service account

The calendar runs as a service account on the Pi, an account that cannot sign in, named by `CALENDAR_UID` and `CALENDAR_GID` in `.env`. It owns the data folder and nothing else. Running as the image's own `node` user was passed over because its id, 1000, is usually the first person account on the Pi. Neither setting has a default, so the calendar does not start under an account nobody chose.

### The first admin

Only an admin can register a device, so the first one is added from outside the calendar, with [SQL run on the database](adding-an-admin.md). A command built into the server was rejected by the project owner. The same script promotes a name and recovers from a lockout, and a test runs it from the wiki page against the schema, so the page cannot drift from the database. Changes made this way are not in the admin log.

`sqlite3` runs on the Pi rather than in the calendar's image, which does not have it. It runs with `sudo`, because the database belongs to the calendar's service account. Writing to the database does not change its owner. Assumed: SQLite, run as `root`, gives the journal file it makes during a write the database's owner, as its source code does.

### The camera feed

The calendar can show footage from a camera that saves into an OMV shared folder, through `CAMERA_FEED_DIR`. Three layers keep the calendar from changing that footage: `compose.yaml` mounts the folder read-only, the service account gets only read and enter permission through an ACL (a list of named permissions on a folder), and the calendar's code never writes there. A mistake in one layer still leaves the other two, and the footage is something the camera must keep writing, so a write by the calendar would be worse than a missing picture. The account is not added to the share's group, because OMV groups often can write. The container runs as `CALENDAR_UID` and `CALENDAR_GID`, so the host's permissions for that account decide what it can read.

A mount needs a source, and a short-syntax line with an empty source is rejected by compose, which would break every install that does not use the feed and the start-up check. So when `CAMERA_FEED_DIR` is empty the line falls back to the data folder that is already mounted, read-only. Nothing reads it, because `CAMERA_FEED` is empty then, and it makes no new host folder. A separate override file was passed over because it makes the update steps longer and a forgotten file silently turns the camera off. An invented placeholder folder was passed over because Docker would create it on the Pi as `root`.

### Names

On the home network a small script, run by one `avahi-alias@<name>` unit per name, announces `<name>.local` with the address of the network that holds the default route. A name server for the home network was passed over because the router cannot hand it out.

`.local` lookups do not cross Tailscale, so `coredns` answers `calendar.home.arpa` and `omv.home.arpa` with the Pi's Tailscale address, and listens on that address only. The Tailscale split DNS setting sends devices there for `home.arpa`.

### Settings and data

The bundle holds `.env.example`, which the owner copies once, so a newer bundle never overwrites settings. The database sits in a folder on the Pi that is mounted into the calendar, so replacing or removing containers keeps it. The version changes only when the owner pulls and restarts.

A release can change the database as it starts, and going back to an earlier one depends on what changed. Once the database has been upgraded so that the logs refer to names by id, [going back](overview.md#go-back-to-an-earlier-release) needs the backup made before the update. The same holds once the upgrade has dropped the event categories, which only the backup still holds. Assumed: an earlier release starts on such a database and fails when it saves a change, because it writes the old columns. It holds too once the upgrade has made ends optional and removed the one-hour ones. Assumed: an earlier release then starts but does not list events without an end. After a [stopped upgrade](fixing-a-stopped-upgrade.md) there is nothing to restore. Device registration only added tables, so while the logs still hold names as text, a release from before it runs on the same database, ignores the registrations and is open to everyone again.

## Checked and unchecked

Checked, before the start-up check registered a device: it passed on a development machine under Docker Desktop with an x86 image and with an emulated ARM 64-bit image, and failed when the proxy was changed to pass a forged header on. Checked against the files: the workflow's jobs and permissions.

Checked, also before that: the workflow's `check` job, with its start-up check, passed on a pull request on GitHub's ARM 64-bit runner. Unchecked: the check that registers a device, with its `sudo sqlite3` command, has not run, and only the pull request run will run it. Its requests and the page's SQL passed against a server started without Docker, with Python's SQLite in place of `sqlite3`. Unchecked: the `publish` job has not run, so pushing the image and uploading the bundle are untested. Unchecked: nothing was run on a Raspberry Pi.

Checked, for the camera feed: `docker compose config` with a made-up `.env` shows the read-only mount and the fallback described above. Unchecked: the ACL steps, the OMV screens and a real camera writing were not tried.
