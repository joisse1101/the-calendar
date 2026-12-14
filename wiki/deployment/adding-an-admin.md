# Adding an admin

The calendar opens only on a registered device, and only an admin can register one. So the first admin is added by hand, with SQL (database commands) run on the calendar's database file while the calendar keeps running. The same steps give another name the admin right and get you back in when no admin can.

Changes made this way are not listed in the admin log on the admin page.

| I want to | Do this |
| --- | --- |
| Add the first admin | [Add the first admin](#add-the-first-admin) |
| Make another name an admin, or get back in | [Promotion and lockout](#promotion-and-lockout) |
| See who is registered | [Check the result](#check-the-result) |
| Do this where I develop the code | [On a development machine](#on-a-development-machine) |

## Add the first admin

The calendar must already be running, as [First install](overview.md#first-install) describes.

1. On the Pi, install `sqlite3`, the command line tool that reads and writes the database. Do this once:

```sh
sudo apt update
sudo apt install -y sqlite3
```

2. Open the calendar on the admin's own device. It shows a 6-character code.
3. On the Pi, open a new file with `nano ~/calendar/admin.sql`, paste in [the script](#the-script) and save it.
4. In the file, replace the three values on the line that starts with `INSERT INTO input`, and nothing else.
5. [Run it](#run-it) within 10 minutes of reading the code, then read [what it prints](#what-it-prints).

### The script

```sql
CREATE TEMP TABLE input (name TEXT, code TEXT, label TEXT);
INSERT INTO input (name, code, label) VALUES ('alice', 'ABC-234', 'alice laptop');

BEGIN IMMEDIATE;

-- Adds the name as an admin. A name that exists, in any case, is made an admin and enabled.
INSERT INTO names (name, is_admin)
  SELECT trim(name), 1 FROM input WHERE true
  ON CONFLICT (name) DO UPDATE SET is_admin = 1, is_disabled = 0;
SELECT 'names added or updated: ' || changes();

-- Registers the waiting device that shows the code, if the code has not expired.
UPDATE devices
SET name_id = (SELECT n.id FROM names n JOIN input i ON n.name = trim(i.name)),
    label = (SELECT trim(label) FROM input),
    code = NULL,
    code_expires_at = NULL
WHERE code = (SELECT upper(replace(replace(code, '-', ''), ' ', '')) FROM input)
  AND code_expires_at > strftime('%Y-%m-%dT%H:%M:%fZ','now');
SELECT 'devices registered: ' || changes();

COMMIT;
DROP TABLE temp.input;
```

| Replace | With |
| --- | --- |
| `alice` | The admin's name, 1 to 60 characters. Spaces at the start or end are dropped |
| `ABC-234` | The code on the device's screen, in either case and with or without the hyphen |
| `alice laptop` | A name for the device, 1 to 60 characters. Spaces at the start or end are dropped |

Keep the quotes around each value. Write an apostrophe inside a value twice, so the label "alice's laptop" is typed as `'alice''s laptop'`. If the name already exists and has letters outside A to Z, type it exactly as the admin page shows it, because the database ignores case for A to Z only.

### Run it

```sh
cd ~/calendar
if sudo test -f data/calendar.db; then
  sudo sqlite3 -bail -cmd ".timeout 5000" data/calendar.db < admin.sql
else
  echo "No database at data/calendar.db, so nothing was changed"
fi
```

The command checks for the file first, because `sqlite3` creates an empty database at a path that has none. If `CALENDAR_DATA_DIR` in `.env` names another folder, use its `calendar.db` in both places.

`sudo` is needed because the database belongs to the calendar's service account, not to you.

`-cmd ".timeout 5000"` waits up to 5 seconds when the calendar is writing at the same moment, and `-bail` stops at the first error.

### What it prints

| Output | Meaning |
| --- | --- |
| `names added or updated: 1` and `devices registered: 1` | Done. Within a few seconds the device opens the calendar, with an "Admin" link |
| `devices registered: 0` after you typed a code | The name is an admin, but no waiting device shows that code. It was mistyped or has expired, or the device is already registered. Read the code on the screen now, change it in the file and run the command again |
| `devices registered: 0` after you typed `''` as the code | Expected: you ran the script only to [promote or enable a name](#promotion-and-lockout), so no device was to be registered. Done |
| An error message | The script stopped and changed nothing |

Running the script again is safe: it never adds a name twice and never moves a registered device. Delete `~/calendar/admin.sql` when you are done, or keep it for next time.

## Promotion and lockout

When another admin can still open the admin page, use the "Admin" switch there instead. A lockout is when none can, because every admin device was removed or lost, or the admin's name was disabled. Run the same script for it:

- To register a new admin device, give the name and the code the device shows.
- To promote or enable a name whose devices are already registered, type `''` (two quotes) in place of the code, so that no waiting device is matched.

The script also enables the name, so every device still registered under it works again, including a lost one. Remove a lost device on the admin page afterwards. A device that already has the calendar open shows the "Admin" link after you reload the page.

## Check the result

The device that showed the code says "Registered as alice. Opening the calendar." with the name you gave. To list every name and its registered devices on the Pi:

```sh
cd ~/calendar
sudo sqlite3 -header -column -cmd ".timeout 5000" data/calendar.db \
  "SELECT n.name, n.is_admin, n.is_disabled, d.label FROM names n LEFT JOIN devices d ON d.name_id = n.id AND d.removed_at IS NULL;"
```

Removed devices are kept in the database for the admin log, and `d.removed_at IS NULL` leaves them out. A database that has not been upgraded, for example after a [stopped upgrade](fixing-a-stopped-upgrade.md), has no such column, so leave out `AND d.removed_at IS NULL` there.

## One registration per address

A browser keeps a separate identity for each address, so a device that uses both `calendar.local` and `calendar.home.arpa` shows a second code on the second address. Register it once for each: the first with this page, and the second on the [admin page](../device-access/overview.md#register-a-device). Give the two labels that tell them apart, such as "alice laptop home" and "alice laptop away".

## On a development machine

Start the calendar with `npm run dev`, open the page it prints, and install `sqlite3` if the machine has none. The database is `server/data/calendar.db`, or the file that `DATABASE_FILE` names. <!-- docs-check: ignore -->

Save [the script](#the-script) with your values as `.scratch/admin.sql`, which git ignores. From the repository root, check that the database file exists, because `sqlite3` would otherwise create an empty one, and then run the script as yourself: <!-- docs-check: ignore -->

```sh
ls server/data/calendar.db
sqlite3 -bail -cmd ".timeout 5000" server/data/calendar.db ".read .scratch/admin.sql"
```

## Checked and unchecked

Checked by `server/src/addingAnAdmin.test.ts`, which reads the script from this page and runs it against the database schema: it registers a waiting device as an admin, changes no device when run again, enables and promotes an existing name, drops spaces around a typed name and label, and leaves an expired code waiting. Checked once, outside the tests: the query under [Check the result](#check-the-result) ran in Python's SQLite against a mock database, where it left out a removed device after the upgrade and failed with `no such column` before it.

Unchecked: none of the commands on this page have been run on a Raspberry Pi or on a development machine. The [start-up check](design.md#start-up-check) runs the script with `sudo sqlite3`, and it has not run since it began to do so.
