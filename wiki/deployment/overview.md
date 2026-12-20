# Deployment on a Raspberry Pi

This page says how to install the calendar on a 64-bit Raspberry Pi that already runs OpenMediaVault (OMV, a storage server with its own web admin page), and how to update, back up and undo it. A published GitHub Release provides everything the Pi needs: a container image (the calendar packed with what it runs on) and a bundle of setup files.

| I want to | Do this |
| --- | --- |
| Publish a new version | [Publish a release](#publish-a-release) |
| Install on the Pi for the first time | [First install](#first-install) |
| Know which address to type | [The four names](#the-four-names) |
| Let in the first admin, or get back in when no admin can | [Adding an admin](adding-an-admin.md) |
| Move to a newer release | [Update](#update) |
| Start the calendar after an update stopped on the database | [Fixing a stopped upgrade](fixing-a-stopped-upgrade.md) |
| Return to an earlier release | [Go back to an earlier release](#go-back-to-an-earlier-release) |
| Save or restore the events | [Back up and restore](#back-up-and-restore) |
| Fix a name after the Pi got a new address | [When the Pi's address changes](#when-the-pis-address-changes) |
| Show the camera's footage in the calendar | [Show the camera feed](#show-the-camera-feed) |
| Put another app on the Pi | [Add another app](#add-another-app) |
| Undo the installation | [Remove it](#remove-it) |
| Understand why it is built this way | Read the [design](design.md) |

In the commands below, replace `<owner>`, `<repo>`, `<pi-home-address>` (the Pi's address on the home network) and `<pi-tailscale-address>` (its address in Tailscale, a private network between the owner's devices) with your own values. Replace `v1.0.0` with the release you want.

## The four names

The calendar opens only on a device that an admin has registered (see [Device access](../device-access/overview.md)). Anyone else who reaches one of its names sees only a code screen. OMV keeps its own sign-in.

| Address | Opens | Works on |
| --- | --- | --- |
| `http://calendar.local` | The calendar | Devices on the home network |
| `http://omv.local` | The OMV admin page | Devices on the home network |
| `http://calendar.home.arpa` | The calendar | Devices with Tailscale on, at home or away |
| `http://omv.home.arpa` | The OMV admin page | Devices with Tailscale on, at home or away |

A browser keeps a separate identity for each address, so a device that uses both calendar names is registered once for each.

All four are plain `http`, so type the `http://` part if the browser searches instead. Plain `http` also means that what identifies a registered device crosses the home network unencrypted, so someone who can read that network's traffic could copy it. Tailscale encrypts its own traffic, and HTTPS is not set up. Assumed: a few devices do not look up `.local` names, because support depends on the device; such a device needs Tailscale and the `.home.arpa` names.

Port 80 answers these four names only. A request under the Pi's own name, its Tailscale name or its bare address is closed with no page. OMV's own port, 8080, still answers any name or address, which is also the way into OMV if the proxy on port 80 is down.

## Publish a release

Releases are tags on `main`.

1. On GitHub, create a release with a new tag such as `v1.0.0` and publish it.
2. Wait for the `release` workflow to finish. It builds and tests the project, starts the Pi setup as a check, and only then publishes the image and attaches `calendar-pi-v1.0.0.tar.gz` to the release.

If a check fails, nothing is published, although the release itself stays listed on GitHub without a bundle. A release marked as a pre-release publishes its own tag and leaves `latest`, the version a default installation pulls, where it was. So `latest` does not exist until a release that is not a pre-release has been published.

### Make the image public

The first release creates the image package on GitHub, and the Pi can only pull it without signing in when the package is public. Assumed: a new package may start as private, and it is changed on GitHub under your profile or organization, in Packages, then the package, Package settings, Change visibility, Public. Assumed: GitHub does not let a public package be made private again.

## First install

Do the steps in this order. Publish the first release and make the image public before you start. The Pi also needs Tailscale installed and signed in.

The calendar runs under its own service account, an account that exists only to run it. You create that account before the first start, in [Create the service account](#create-the-service-account). Do not use your own account or the first user of the Pi, because the calendar is a network service and would get that account's ownership of files.

### Install the tools

1. Install Docker Engine with its Compose plugin. Assumed: Docker's guide for Debian (`https://docs.docker.com/engine/install/debian/`) fits the system OMV runs on.
2. Install the tool that announces `.local` names and `sqlite3`, which [adds the first admin](#add-the-first-admin), and make sure Docker starts when the Pi boots:

```sh
sudo apt update
sudo apt install -y avahi-utils sqlite3
sudo systemctl enable --now docker
sudo docker compose version
```

### Create the service account

Create an account named `calendar` that cannot sign in and has no home folder, then note its two numbers:

```sh
sudo useradd --system --user-group --no-create-home --shell /usr/sbin/nologin calendar
id -u calendar
id -g calendar
```

If `useradd` says the user already exists, keep it and run the two `id` commands. The account needs no password and must not be added to the `sudo` or `docker` group. You still run the `docker compose` commands yourself with `sudo`.

### Unpack the bundle and set it up

1. Download and unpack the bundle into a folder that will stay, here `~/calendar`:

```sh
mkdir -p ~/calendar
cd ~/calendar
TAG=v1.0.0
wget "https://github.com/<owner>/<repo>/releases/download/$TAG/calendar-pi-$TAG.tar.gz"
tar -xzf "calendar-pi-$TAG.tar.gz"
```

2. Copy the settings file. Do this once only, because `.env` holds your settings and no later bundle touches it:

```sh
cp .env.example .env
tailscale ip -4
nano .env
```

In `.env`, set `TAILSCALE_ADDRESS` to the address that `tailscale ip -4` printed, and `CALENDAR_UID` and `CALENDAR_GID` to the numbers that the two `id` commands printed. The release has already filled in `CALENDAR_IMAGE`. The other settings can stay:

| Setting | Meaning | Default |
| --- | --- | --- |
| `TAILSCALE_ADDRESS` | The address the name server listens on and answers with | A placeholder you must replace |
| `CALENDAR_IMAGE` | Where the image is pulled from | Filled in by the release |
| `CALENDAR_VERSION` | `latest`, or a release tag such as `v1.0.0` | `latest` |
| `CALENDAR_UID` | The user id the calendar runs as | None: you must set it |
| `CALENDAR_GID` | The group id the calendar runs as | None: you must set it |
| `CALENDAR_DATA_DIR` | The folder that holds the database | `data`, beside `compose.yaml` |
| `CAMERA_FEED_DIR` | The camera's shared folder, mounted read-only; see [Show the camera feed](#show-the-camera-feed) | Empty: the camera feed is off |

3. Create the data folder, owned by the service account, before the first start. The calendar cannot write to a folder it does not own:

```sh
sudo install -d -o calendar -g calendar ~/calendar/data
```

### Move OMV to port 8080

OMV uses port 80, which the calendar's proxy needs. Move OMV first, so that you are never locked out.

1. Assumed: in the OMV admin page, open System, then Workbench, change Port from 80 to 8080, save, and apply the pending change when OMV asks.
2. Open `http://<pi-home-address>:8080` and sign in.

Do not continue until that page opens. Assumed: if it does not, `sudo omv-firstaid` on the Pi can set the admin page's port again.

### Start it

```sh
cd ~/calendar
sudo docker compose pull
sudo docker compose up -d
sudo docker compose ps
```

All three services (`calendar`, `nginx` and `coredns`) should be listed as running. `coredns` restarts until Tailscale is up, so check `tailscale status` if it keeps restarting.

### Announce the `.local` names

```sh
cd ~/calendar
sudo install -m 755 avahi-alias.sh /usr/local/bin/
sudo install -m 644 avahi-alias@.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now avahi-alias@calendar avahi-alias@omv
systemctl status avahi-alias@calendar avahi-alias@omv
```

Assumed: the `avahi-daemon` service the units need is already running, because OMV uses it.

### Tell Tailscale where to ask

This setting, called split DNS, makes Tailscale devices ask the Pi about names ending in `home.arpa` and nothing else.

1. Assumed: in the Tailscale admin page, open DNS and, under Nameservers, add a custom nameserver.
2. Enter `<pi-tailscale-address>`.
3. Turn on the option that restricts it to a domain (split DNS) and enter `home.arpa`.
4. Save.

Assumed: each device must also have Tailscale's DNS settings turned on, and if the tailnet (your Tailscale network) limits which devices may talk to which, they must be allowed to reach the Pi on ports 53 and 80.

### Add the first admin

A new installation has no registered device, so every device shows a code screen. Register your own as the first admin with [Adding an admin](adding-an-admin.md#add-the-first-admin). Every other device is then registered from the admin page.

### Check the result

Each `calendar` name shows the calendar on a registered device and the code screen on any other, and both show that the name works.

1. On a device on the home network without Tailscale, open `http://calendar.local` and `http://omv.local`.
2. On a device with Tailscale on and off the home network, open `http://calendar.home.arpa` and `http://omv.home.arpa`.
3. Restart the Pi with `sudo reboot`, then open the names again. Everything comes back by itself.

Containers that you stopped yourself stay stopped after a restart, so start them again with `sudo docker compose up -d`.

## Update

The Pi changes version only when you do this. Back up first, because a newer release may change the database in a way an older one cannot read.

1. [Back up](#back-up-and-restore) the data.
2. Download and unpack the new bundle over the old one. It replaces `compose.yaml`, `nginx.conf`, `Corefile`, the alias files and `.env.example`, and leaves `.env` and the data alone:

```sh
cd ~/calendar
TAG=v1.1.0
wget "https://github.com/<owner>/<repo>/releases/download/$TAG/calendar-pi-$TAG.tar.gz"
tar -xzf "calendar-pi-$TAG.tar.gz"
```

3. If `CALENDAR_VERSION` in `.env` names a tag, change it to the new one. A pre-release is run only by naming its tag there.
4. Pull and restart. `--force-recreate` is needed because a plain `up -d` does not reload `nginx.conf` or `Corefile`:

```sh
sudo docker compose pull
sudo docker compose up -d --force-recreate
```

5. If the alias script or unit changed, install them again:

```sh
sudo install -m 755 avahi-alias.sh /usr/local/bin/
sudo install -m 644 avahi-alias@.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl restart avahi-alias@calendar avahi-alias@omv
```

6. When the update is the one that brings device registration, every device starts unregistered and nobody can use the calendar until you [add the first admin](adding-an-admin.md#add-the-first-admin). The events and the change log are unchanged.
7. When the update is the one that makes the change log and the admin log refer to names by id, the database is upgraded as the calendar starts. Check that it started with `sudo docker compose logs --tail 40 calendar`. If the log lists rows that cannot be converted, follow [Fixing a stopped upgrade](fixing-a-stopped-upgrade.md). After the upgrade, an earlier release cannot save changes to this database, so [going back](#go-back-to-an-earlier-release) needs the backup from step 1. Names found only in the change log appear on the admin page as disabled names.
8. When the update is the one that removes event categories, the database is upgraded as the calendar starts, and the stored category of every event is deleted for good. The events and both logs are otherwise kept. Reload any page that was open during the update. After the upgrade, [going back](#go-back-to-an-earlier-release) needs the backup from step 1.
9. When the update is the one that makes an event's end optional, the database is upgraded as the calendar starts, and every timed event that lasts exactly one hour loses its end for good. The calendar used to fill that end in, so it cannot tell it from one a person meant; the backup from step 1 still holds them. All other ends, the events and both logs are kept. Check that it started with `sudo docker compose logs --tail 40 calendar`, and if the log lists rows that point at no row, follow [Fixing a stopped upgrade](fixing-a-stopped-upgrade.md). Reload any page that was open during the update. After the upgrade, [going back](#go-back-to-an-earlier-release) needs the backup from step 1.
10. When the update is the one that adds repeating events, the database is upgraded as the calendar starts, and every stored row is kept. Reload any page that was open during the update. After the upgrade, [going back](#go-back-to-an-earlier-release) needs the backup from step 1.
11. When the update is the one that adds the optional camera feed, nothing is upgraded in the database and there is nothing to do if you do not use it. To use it, follow [Show the camera feed](#show-the-camera-feed).

## Show the camera feed

This section lets the calendar show the footage of a camera that saves its files in an OMV shared folder (a folder OMV shares over the network) on the same Pi. The calendar only reads that folder. Three layers keep it from ever changing the footage, and the [design](design.md#the-camera-feed) says why. The setting is optional: with `CAMERA_FEED_DIR` empty, the calendar starts as before and shows no Camera option.

The calendar runs as the service account `calendar` (see [Create the service account](#create-the-service-account)), so the Pi's permissions for that account decide what it can read. The steps give it read and enter permission on the share and nothing more. Enter permission, shown as `x`, lets an account open a folder and go through it. An ACL (access control list) is a list of extra permissions on a file or folder for named accounts, beside its owner and group.

1. Find the share's path on the Pi. OMV puts a share under `/srv`, in a folder such as `/srv/dev-disk-by-uuid-<id>/<share name>`. Assumed: in the OMV admin page, Storage, then Shared Folders, lists the share, and `ls /srv` on the Pi shows the disk's folder. Below, `<feed>` stands for this path.
2. Check that the account can enter every folder above the share, and that the ACL tools are installed:

```sh
namei -l <feed>
sudo apt install -y acl
```

`namei -l` lists each folder on the way with its permissions. The account `calendar` needs the `x` permission for others, or an entry of its own, on every level. If a level lacks it, add it with `sudo setfacl -m u:calendar:x <that folder>`, which adds enter permission and no read permission. `acl` provides `setfacl` and `getfacl`. Assumed: the share's file system is mounted with ACL support, because OMV's ext4 disks normally are.

3. Give `calendar` read and enter permission on what is in the share now and on what the camera adds later:

```sh
sudo setfacl -R -m u:calendar:rX <feed>
sudo setfacl -R -d -m u:calendar:rX <feed>
getfacl <feed>
```

The first command changes what exists. The second, with `-d`, sets the default ACL, which every new folder and file inherits, such as the camera's next dated folder. The capital `X` enters folders and reads files without making them runnable. `getfacl` should now list `user:calendar:r-x` and `default:user:calendar:r-x`. Assumed: the same can be set in OMV, in Storage, Shared Folders, by selecting the share and opening its Permissions or ACL button; the names of the screen's buttons were not checked. Assumed: saving the share's permissions in OMV may rewrite the ACL, so run `getfacl` again afterwards.

4. Do not add `calendar` to the share's group or to the `users` group, because OMV groups often have write permission on a share, and the account would then be able to write. Leave the camera's own account and its access as they are, because the camera must keep writing. The named entry for `calendar` adds read and enter only, so the entries in `getfacl` for the owner, the group and the camera's account must read the same as before. Check also that the `mask` line, the ceiling that an ACL puts on named entries and the group, still lets the camera write. Assumed: `setfacl` leaves the mask as it was, because the mask grows only to fit the new entry.
5. Put the share's path in `.env` and restart:

```sh
cd ~/calendar
nano .env
sudo docker compose up -d
```

In `.env`, set `CAMERA_FEED_DIR=<feed>`. A plain `up -d` is enough, because the container's settings changed, and `--force-recreate` is not needed for this.

6. Check all three layers. As the account itself, reading works and writing is refused:

```sh
sudo -u calendar test -r <feed> && echo can read
sudo -u calendar touch <feed>/write-test
```

The `touch` must print `Permission denied`. If it created the file, remove it with `sudo rm <feed>/write-test` and go back to step 4. Inside the container, listing works and writing is refused:

```sh
sudo docker compose exec calendar ls /app/camera
sudo docker compose exec calendar sh -c 'touch /app/camera/write-test'
```

The `touch` must print `Read-only file system`. Then check that the camera, or another account that is meant to write, can still add a file. Last, open the calendar on a registered device and look for the Camera option in the day view.

The three layers are the mount, which the container sees as read-only, the account's permission on the Pi, and the calendar's code, which never writes to the folder. A mistake in one leaves the other two, so a wrong ACL does not let the calendar change footage, and nor does a wrong mount.

If the Camera option does not show, `CAMERA_FEED_DIR` is empty or the container was not restarted after you set it. If it shows "Can't read the feed folder", the account cannot enter one of the folders on the way, or the path in `.env` is wrong. Run `namei -l <feed>` again and the `sudo -u calendar test -r <feed>` check.

## Go back to an earlier release

1. Set `CALENDAR_VERSION` in `.env` to the earlier tag, such as `v1.0.0`.
2. If the newer release changed the database in a way the earlier one cannot read, [restore](#back-up-and-restore) the backup made before you updated to it. Events changed since that backup are lost.
   - A database upgraded so that the logs refer to names by id needs the restore, because an earlier release cannot save changes to it.
   - A database upgraded so that events have no category needs the restore too. The restore is also the only way to get the categories back.
   - A database upgraded so that an event's end is optional needs the restore as well. The restore is also the only way to get the removed one-hour ends back.
   - A database upgraded for repeating events needs the restore. Assumed: the earlier release starts on it, but shows a repeating event only once and lets an edit or delete of it act on every date.
   - A [stopped upgrade](fixing-a-stopped-upgrade.md) needs no restore, because it changed nothing that the earlier release reads.
   - Going back from device registration to a release from before it needs no restore while the logs still hold names as text, because registration only added tables, which the earlier release ignores.

   **A release from before device registration opens the calendar to everyone who can reach it**, to read and change every event. Without a restore, the registrations stay in the database and apply again when you update.
3. Run the earlier release:

```sh
cd ~/calendar
sudo docker compose pull
sudo docker compose up -d
```

## Back up and restore

Backups are not automatic. Stop the calendar first, so the database is not written while it is copied. The commands assume the data folder is the default `~/calendar/data`.

To back up:

```sh
cd ~/calendar
sudo docker compose stop calendar
sudo tar -czf ~/calendar-backup-$(date +%F).tar.gz -C ~/calendar data
sudo docker compose start calendar
```

The file name holds the date, so a second backup on the same day replaces the first. Copy the file off the Pi, so that a failed memory card does not take both.

A backup holds the names and registered devices as well as the events, so restoring also undoes what admins changed since it was made. To restore, replace `<date>` with the date in the backup's name. The current data is kept aside under a new name:

```sh
cd ~/calendar
sudo docker compose stop calendar
sudo mv data data-before-restore-$(date +%s)
sudo tar -xzf ~/calendar-backup-<date>.tar.gz -C ~/calendar
sudo chown -R calendar:calendar data
sudo docker compose start calendar
```

The `chown` line matters on a rebuilt Pi, where the service account may have other numbers than in the backup. Put the new numbers in `.env` too.

## When the Pi's address changes

The `.local` names are announced with the address the Pi had when the alias units started. Reserve the address in the router if you can, and otherwise restart the units after a change:

```sh
sudo systemctl restart avahi-alias@calendar avahi-alias@omv
```

If the Pi's Tailscale address changes, put the new one in `.env` and in the Tailscale DNS setting, then run `sudo docker compose up -d`.

## Add another app

Each app gets one port on the Pi that only the Pi itself can reach, one name block in the proxy, one alias unit and one entry in the name server. In the steps, `<app>` is the new name and `<port>` a free port.

1. Add a service to `compose.yaml` that publishes `127.0.0.1:<port>` and has `restart: unless-stopped`. Give it a service account of its own, as the calendar has.
2. Add a `server` block to `nginx.conf` with `server_name <app>.local <app>.home.arpa;` that passes requests to `127.0.0.1:<port>`.
3. In `Corefile`, add `<app>` to both `match` lines, so they read `(calendar|omv|<app>)`.
4. Apply it and announce the name:

```sh
sudo docker compose up -d --force-recreate
sudo systemctl enable --now avahi-alias@<app>
```

A newer bundle overwrites these three files. So make the change in `deploy/pi/` in the repository, or make it again after each update. The Tailscale setting already covers every name ending in `home.arpa`.

## Remove it

1. Stop the services and the announcements:

```sh
cd ~/calendar
sudo docker compose down
sudo systemctl disable --now avahi-alias@calendar avahi-alias@omv
```

2. Set OMV's port back to 80.
3. Remove the `home.arpa` nameserver in the Tailscale admin page.

The data folder stays until you delete it. The service account can be removed with `sudo userdel calendar` once you no longer need that data.

## Checked and unchecked

Checked by running the start-up check, as it was before device registration, on a development machine with Docker, with a stand-in for OMV: the proxy serves the calendar and passes on to port 8080 under the four names, closes other names without a response, replaces a forged client address, keeps the request limit per device, and the name server answers the two `.home.arpa` names. Checked against the files in `deploy/pi/`: the settings and file names.

Checked in the code, not on a Pi: the upgrade to ids, the upgrade that drops categories and the upgrade that makes ends optional run when the calendar starts. Assumed: a release from before either of the first two starts on an upgraded database and fails when it saves a change, because it writes the old columns. Assumed: a release from before the third starts too, but does not list events without an end. Unchecked: none of the steps were followed on a Raspberry Pi, including the OMV port change, the `.local` announcements, the Tailscale setting, a restart, an update, and backup and restore. Checked: the workflow built, tested and ran the start-up check on a pull request on GitHub, before device registration. Unchecked: the start-up check that registers a device has not run. Unchecked: publishing a release has not been run.

Checked for the camera feed with `docker compose config` and a made-up `.env`: a set `CAMERA_FEED_DIR` gives a read-only mount at `/app/camera` and `CAMERA_FEED` set in the container, and an empty or missing one gives an empty `CAMERA_FEED` and a still valid file. Unchecked: none of the camera feed steps were followed on a real Pi or OMV, including the OMV screen names, how ACLs behave on the real disk, the mask, and a real camera writing while the ACL is set. Unchecked: the start-up check was not run after the camera lines were added to `compose.yaml`.
