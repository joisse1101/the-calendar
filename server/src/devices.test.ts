import type { DeviceSession } from "@calendar/shared";
import { describe, expect, it } from "vitest";
import { openDatabase, type Db } from "./db.js";
import {
  CODE_ALPHABET,
  CODE_LENGTH,
  DeviceBlockedError,
  DeviceUnregisteredError,
  MAX_WAITING_DEVICES,
  authenticateDevice,
  claimWaitingDevice,
  readDeviceSession,
  readRegisteredDevice,
} from "./devices.js";
import { readOverview, removeDevice } from "./names.js";
import { registerTestDevice } from "./testing/testDevice.js";

function setup() {
  const db = openDatabase(":memory:");
  let now = "2026-05-01T08:00:00.000Z";
  const clock = (): string => now;
  return {
    db,
    clock,
    visit: (token?: string) => readDeviceSession(db, token, { clock }),
    setTime: (time: string) => {
      now = time;
    },
  };
}

function addName(db: Db, name: string, isAdmin = false): number {
  return Number(
    db.prepare("INSERT INTO names (name, is_admin) VALUES (?, ?)").run(name, isAdmin ? 1 : 0)
      .lastInsertRowid,
  );
}

function codeOf(session: DeviceSession): string {
  if (session.status !== "pending") {
    throw new Error(`expected a pending device, got ${session.status}`);
  }
  return session.code;
}

/** A new device registered under a new name. */
function register(fixture: ReturnType<typeof setup>, name: string, isAdmin = false) {
  const { token, session } = fixture.visit();
  const nameId = addName(fixture.db, name, isAdmin);
  claimWaitingDevice(fixture.db, { code: codeOf(session), label: "Phone", nameId }, fixture.clock());
  return { token, nameId };
}

const countDevices = (db: Db): unknown => db.prepare("SELECT count(*) AS n FROM devices").get();

describe("device identity", () => {
  it("stores only a hash of the 32 byte token it issues", () => {
    const { db, visit } = setup();

    const { token } = visit();

    expect(Buffer.from(token, "base64url")).toHaveLength(32);
    const rows = db.prepare("SELECT * FROM devices").all();
    expect(JSON.stringify(rows)).not.toContain(token);
  });

  it("keeps a registered device registered days later (reload)", () => {
    const fixture = setup();
    const { token } = register(fixture, "alice");

    fixture.setTime("2026-05-09T08:00:00.000Z");
    const later = fixture.visit(token);

    expect(later.token).toBe(token);
    expect(later.session.status).toBe("registered");
  });

  it("treats a browser without a stored token as a new device (cleared data)", () => {
    const fixture = setup();
    register(fixture, "alice");

    const { session } = fixture.visit();

    expect(session.status).toBe("pending");
    expect(countDevices(fixture.db)).toEqual({ n: 2 });
  });

  it("replaces a token it never issued and treats the device as new (forged)", () => {
    const { db, visit, clock } = setup();

    const { token, session } = visit("mock-forged-token");

    expect(token).not.toBe("mock-forged-token");
    expect(session.status).toBe("pending");
    expect(() => authenticateDevice(db, "mock-forged-token", { clock })).toThrow(
      DeviceUnregisteredError,
    );
  });
});

describe("device state", () => {
  it("gives a new device a token and a pending state with a code", () => {
    const { visit } = setup();

    const { token, session } = visit();

    expect(token).not.toBe("");
    expect(session).toMatchObject({ status: "pending", expiresAt: "2026-05-01T08:10:00.000Z" });
  });

  it("gives a registered device its name, name id, admin right and all names in id order", () => {
    const fixture = setup();
    const { token, nameId } = register(fixture, "carol", true);
    const aliceId = addName(fixture.db, "alice");
    fixture.db.prepare("UPDATE names SET is_disabled = 1 WHERE id = ?").run(aliceId);

    const { session } = fixture.visit(token);

    expect(session).toEqual({
      status: "registered",
      nameId,
      name: "carol",
      isAdmin: true,
      names: [
        { id: nameId, name: "carol", isDisabled: false, colour: null },
        { id: aliceId, name: "alice", isDisabled: true, colour: null },
      ],
    });
  });

  it("gives a device under a disabled name the blocked state and no code", () => {
    const fixture = setup();
    const { token } = register(fixture, "alice");
    fixture.db.exec("UPDATE names SET is_disabled = 1");

    const { session } = fixture.visit(token);

    expect(session).toEqual({ status: "blocked" });
    expect(() => authenticateDevice(fixture.db, token, { clock: fixture.clock })).toThrow(
      DeviceBlockedError,
    );
  });

  it("refuses a waiting device everything else and creates no device for an unknown one", () => {
    const { db, visit, clock } = setup();
    const { token } = visit();

    expect(() => authenticateDevice(db, token, { clock })).toThrow(DeviceUnregisteredError);
    expect(() => authenticateDevice(db, undefined, { clock })).toThrow(DeviceUnregisteredError);
    expect(countDevices(db)).toEqual({ n: 1 });
  });
});

describe("security code", () => {
  it("is 6 characters from the alphabet without the confusable ones", () => {
    const { visit } = setup();

    for (let i = 0; i < 50; i += 1) {
      const code = codeOf(visit().session);
      expect(code).toHaveLength(CODE_LENGTH);
      expect([...code].every((character) => CODE_ALPHABET.includes(character))).toBe(true);
    }
    expect(CODE_ALPHABET).not.toMatch(/[0O1IL]/);
  });

  it("keeps the same code until it expires", () => {
    const { visit, setTime } = setup();
    const { token, session } = visit();

    setTime("2026-05-01T08:09:59.999Z");

    expect(codeOf(visit(token).session)).toBe(codeOf(session));
  });

  it("gives a different code after 10 minutes, and the old one registers nothing", () => {
    const { db, visit, setTime, clock } = setup();
    const { token, session } = visit();
    const nameId = addName(db, "alice");

    setTime("2026-05-01T08:10:00.000Z");
    const claimOld = () =>
      claimWaitingDevice(db, { code: codeOf(session), label: "Phone", nameId }, clock());

    expect(claimOld()).toBeUndefined();
    expect(codeOf(visit(token).session)).not.toBe(codeOf(session));
    expect(claimOld()).toBeUndefined();
  });

  it("registers at most one device per code", () => {
    const { db, visit, clock } = setup();
    const code = codeOf(visit().session);
    const nameId = addName(db, "alice");

    const first = claimWaitingDevice(db, { code, label: "Phone", nameId }, clock());
    const second = claimWaitingDevice(db, { code, label: "Laptop", nameId }, clock());

    expect(first).toMatchObject({ label: "Phone" });
    expect(second).toBeUndefined();
  });

  it("accepts a code typed in lower case or without the hyphen", () => {
    const { db, visit, clock } = setup();
    const code = codeOf(visit().session);
    const nameId = addName(db, "alice");
    const typed = `${code.slice(0, 3)}-${code.slice(3)}`.toLowerCase();

    expect(claimWaitingDevice(db, { code: typed, label: "Phone", nameId }, clock())).toBeDefined();
  });
});

describe("waiting codes", () => {
  it("discards the oldest waiting device to make room for the 101st", () => {
    const fixture = setup();
    const { db, visit, clock } = fixture;
    const registered = register(fixture, "alice");
    const oldest = visit();
    const second = visit();
    for (let i = 2; i < MAX_WAITING_DEVICES; i += 1) {
      visit();
    }

    const newest = visit();

    expect(db.prepare("SELECT count(*) AS n FROM devices WHERE name_id IS NULL").get()).toEqual({
      n: MAX_WAITING_DEVICES,
    });
    const nameId = registered.nameId;
    const claim = (session: DeviceSession) =>
      claimWaitingDevice(db, { code: codeOf(session), label: "Phone", nameId }, clock());
    expect(claim(oldest.session)).toBeUndefined();
    expect(claim(second.session)).toBeDefined();
    expect(claim(newest.session)).toBeDefined();
    expect(fixture.visit(registered.token).session.status).toBe("registered");
  });
});

describe("removed devices", () => {
  it("are found by neither their token nor their id, even with the old hash", () => {
    const { db, clock } = setup();
    const device = registerTestDevice(db);
    db.prepare("UPDATE devices SET removed_at = ?").run(clock());

    expect(() => authenticateDevice(db, device.token, { clock })).toThrow(DeviceUnregisteredError);
    expect(() => readRegisteredDevice(db, device.deviceId)).toThrow(DeviceUnregisteredError);
  });

  it("are all kept, and the log unchanged, when waiting devices are discarded", () => {
    const { db, visit, clock } = setup();
    const admin = registerTestDevice(db, { isAdmin: true });
    const tablet = registerTestDevice(db, { name: "bob", label: "Kitchen tablet" });
    removeDevice(db, admin.deviceId, tablet.deviceId, { clock });
    // A removal from before the upgrade can leave a removed device with no name.
    db.prepare(
      "INSERT INTO devices (token_hash, label, removed_at) VALUES ('removed-mock', 'Old laptop', ?)",
    ).run(clock());
    db.prepare(
      `INSERT INTO admin_log (actor_id, action, target_device_id, at)
       VALUES (?, 'device_removed', last_insert_rowid(), ?)`,
    ).run(admin.nameId, clock());
    const readRemoved = () =>
      db.prepare("SELECT * FROM devices WHERE removed_at IS NOT NULL ORDER BY id").all();
    const before = { devices: readRemoved(), log: readOverview(db).log };

    for (let i = 0; i <= MAX_WAITING_DEVICES; i += 1) {
      visit();
    }

    expect({ devices: readRemoved(), log: readOverview(db).log }).toEqual(before);
    expect(before.devices).toHaveLength(2);
    expect(
      db
        .prepare("SELECT count(*) FROM devices WHERE name_id IS NULL AND removed_at IS NULL")
        .pluck()
        .get(),
    ).toBe(MAX_WAITING_DEVICES);
  });
});

describe("last seen", () => {
  const lastSeen = (db: Db): unknown =>
    db.prepare("SELECT last_seen_at AS at FROM devices").get();

  it("is written at most once a minute", () => {
    const fixture = setup();
    const { token } = register(fixture, "alice");
    const authenticate = () => authenticateDevice(fixture.db, token, { clock: fixture.clock });

    fixture.setTime("2026-05-01T08:00:59.000Z");
    authenticate();
    expect(lastSeen(fixture.db)).toEqual({ at: "2026-05-01T08:00:00.000Z" });

    fixture.setTime("2026-05-01T08:01:00.000Z");
    authenticate();
    expect(lastSeen(fixture.db)).toEqual({ at: "2026-05-01T08:01:00.000Z" });
  });

  it("is set on a device that SQL attached without one", () => {
    const fixture = setup();
    const { token } = register(fixture, "alice");
    fixture.db.exec("UPDATE devices SET last_seen_at = NULL");

    fixture.visit(token);

    expect(lastSeen(fixture.db)).toEqual({ at: fixture.clock() });
  });
});
