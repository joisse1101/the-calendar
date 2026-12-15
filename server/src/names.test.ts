import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";
import { MIGRATIONS, applySchema, openDatabase, type Db } from "./db.js";
import {
  AdminRequiredError,
  DeviceBlockedError,
  DeviceUnregisteredError,
  authenticateDevice,
  readDeviceSession,
} from "./devices.js";
import {
  CodeAttemptsError,
  CodeInvalidError,
  ColourTakenError,
  NameTakenError,
  NameUnavailableError,
  OwnNameError,
  RecordNotFoundError,
  addName,
  createCodeAttempts,
  readOverview,
  registerDevice,
  removeDevice,
  updateName,
  updateOwnProfile,
} from "./names.js";
import { registerTestDevice } from "./testing/testDevice.js";

const START = "2026-05-01T08:00:00.000Z";
/** A code no waiting device can show, as 0 is not in the alphabet. */
const WRONG_CODE = "000000";

/** An admin "alice" and a member "bob", each with one device. */
function setup() {
  const db = openDatabase(":memory:");
  let now = START;
  const options = { clock: (): string => now };
  const attempts = createCodeAttempts();
  const alice = registerTestDevice(db, { name: "alice", isAdmin: true, label: "Alice's laptop" });
  const bob = registerTestDevice(db, { name: "bob", label: "Bob's phone" });

  function waitingDevice() {
    const { token, session } = readDeviceSession(db, undefined, options);
    if (session.status !== "pending") {
      throw new Error("expected a pending device");
    }
    return { token, code: session.code };
  }

  return {
    db,
    alice,
    bob,
    options,
    waitingDevice,
    setTime: (time: string) => {
      now = time;
    },
    add: (name: string) => addName(db, alice.deviceId, { name, isAdmin: false }, options),
    update: (id: number, update: { isAdmin?: boolean; isDisabled?: boolean }, actor = alice) =>
      updateName(db, actor.deviceId, id, update, options),
    register: (code: string, nameId: number, label = "Kitchen tablet", actor = alice) =>
      registerDevice(db, actor.deviceId, { code, nameId, label }, attempts, options),
    authenticate: (token: string) => authenticateDevice(db, token, options),
    state: (token: string) => readDeviceSession(db, token, options).session,
  };
}

const logOf = (db: Db) =>
  readOverview(db).log.map(({ actor, action, target }) => [actor, action, target]);

describe("add a name", () => {
  it("lists a new name with no devices and lets a device be registered to it", () => {
    const { add, register, waitingDevice, db } = setup();

    const carol = add("carol");

    expect(carol).toEqual({
      id: 3,
      name: "carol",
      isAdmin: false,
      isDisabled: false,
      colour: "blue",
      devices: [],
    });
    expect(register(waitingDevice().code, carol.id).label).toBe("Kitchen tablet");
    expect(readOverview(db).names[2].devices).toHaveLength(1);
  });

  it.each(["alice", "Alice", "ALICE"])("refuses %s while alice exists", (name) => {
    const { add, db } = setup();

    expect(() => add(name)).toThrow(NameTakenError);
    expect(readOverview(db).names).toHaveLength(2);
    expect(logOf(db)).toEqual([]);
  });

  it("compares case beyond ASCII", () => {
    const { add } = setup();
    add("Zoë");

    expect(() => add("ZOË")).toThrow(NameTakenError);
  });
});

describe("disable and enable a name", () => {
  it("blocks every device under the name and restores them without a new code", () => {
    const { update, bob, authenticate, state } = setup();

    update(bob.nameId, { isDisabled: true });

    expect(() => authenticate(bob.token)).toThrow(DeviceBlockedError);
    expect(state(bob.token)).toEqual({ status: "blocked" });

    update(bob.nameId, { isDisabled: false });

    expect(authenticate(bob.token).name).toBe("bob");
    expect(state(bob.token).status).toBe("registered");
  });

  it("registers no device to a disabled or missing name", () => {
    const { update, register, waitingDevice, bob, db } = setup();
    update(bob.nameId, { isDisabled: true });
    const { code } = waitingDevice();

    expect(() => register(code, bob.nameId)).toThrow(NameUnavailableError);
    expect(() => register(code, 99)).toThrow(NameUnavailableError);
    expect(logOf(db)).toHaveLength(1);
  });

  it("refuses a change to a name that does not exist", () => {
    const { update } = setup();

    expect(() => update(99, { isDisabled: true })).toThrow(RecordNotFoundError);
  });
});

describe("admin right", () => {
  it("takes effect from the name's next request, both ways", () => {
    const { update, bob, authenticate, db, options } = setup();
    const addAsBob = (name: string) => addName(db, bob.deviceId, { name, isAdmin: false }, options);

    update(bob.nameId, { isAdmin: true });
    expect(authenticate(bob.token).isAdmin).toBe(true);
    addAsBob("carol");

    update(bob.nameId, { isAdmin: false });
    expect(authenticate(bob.token).isAdmin).toBe(false);
    expect(() => addAsBob("jdoe")).toThrow(AdminRequiredError);
  });
});

describe("an admin's own name", () => {
  it.each([{ isDisabled: true }, { isAdmin: false }])("refuses %j and changes nothing", (change) => {
    const { update, alice, authenticate, db } = setup();

    expect(() => update(alice.nameId, change)).toThrow(OwnNameError);
    expect(authenticate(alice.token).isAdmin).toBe(true);
    expect(logOf(db)).toEqual([]);
  });

  it("stops the second of two admins who disable each other", () => {
    const { update, alice, bob } = setup();
    update(bob.nameId, { isAdmin: true });
    update(alice.nameId, { isDisabled: true }, bob);

    expect(() => update(bob.nameId, { isDisabled: true }, alice)).toThrow(DeviceBlockedError);
  });
});

describe("register a device", () => {
  it("registers the waiting device under the name", () => {
    const { register, waitingDevice, bob, authenticate, db } = setup();
    const { token, code } = waitingDevice();

    register(code, bob.nameId);

    expect(authenticate(token).name).toBe("bob");
    expect(readOverview(db).names[1].devices.map((device) => device.label)).toEqual([
      "Bob's phone",
      "Kitchen tablet",
    ]);
  });

  it("refuses a wrong, used or expired code and registers nothing", () => {
    const { register, waitingDevice, setTime, bob, db } = setup();
    const used = waitingDevice().code;
    register(used, bob.nameId);
    const expired = waitingDevice().code;
    setTime("2026-05-01T08:10:00.000Z");

    for (const code of [WRONG_CODE, used, expired]) {
      expect(() => register(code, bob.nameId, "Old laptop")).toThrow(CodeInvalidError);
    }
    expect(readOverview(db).names[1].devices).toHaveLength(2);
  });
});

describe("remove a device", () => {
  it("returns the device to a new code", () => {
    const { db, alice, bob, options, authenticate, state } = setup();

    removeDevice(db, alice.deviceId, bob.deviceId, options);

    expect(() => authenticate(bob.token)).toThrow(DeviceUnregisteredError);
    expect(state(bob.token).status).toBe("pending");
  });

  it("lets an admin remove their own device", () => {
    const { db, alice, options } = setup();

    removeDevice(db, alice.deviceId, alice.deviceId, options);

    expect(logOf(db)).toEqual([["alice", "device_removed", "Alice's laptop"]]);
  });

  it("refuses a missing device and a waiting one", () => {
    const { db, alice, options, waitingDevice } = setup();
    waitingDevice();
    const { id: waitingId } = db
      .prepare("SELECT id FROM devices WHERE name_id IS NULL")
      .get() as { id: number };

    for (const id of [99, waitingId]) {
      expect(() => removeDevice(db, alice.deviceId, id, options)).toThrow(RecordNotFoundError);
    }
    expect(logOf(db)).toEqual([]);
  });
});

describe("a removed device", () => {
  /** Bob with the phone from `setup` and a removed kitchen tablet. */
  function setupRemoved() {
    const fixture = setup();
    const { token, code } = fixture.waitingDevice();
    const tablet = fixture.register(code, fixture.bob.nameId);
    const remove = () =>
      removeDevice(fixture.db, fixture.alice.deviceId, tablet.id, fixture.options);
    remove();
    return { ...fixture, token, tablet, remove };
  }

  it("is not listed or counted under its name", () => {
    const { db } = setupRemoved();

    const [, bob] = readOverview(db).names;

    expect(bob.devices.map((device) => device.label)).toEqual(["Bob's phone"]);
  });

  it("is not found when removed again, and no entry is stored", () => {
    const { db, remove } = setupRemoved();
    const before = readOverview(db).log;

    expect(remove).toThrow(RecordNotFoundError);

    expect(readOverview(db).log).toEqual(before);
  });

  it("is kept with its label and a token hash that no token has", () => {
    const { db, tablet, bob } = setupRemoved();

    const row = db.prepare("SELECT * FROM devices WHERE id = ?").get(tablet.id);

    expect(row).toMatchObject({
      name_id: bob.nameId,
      label: "Kitchen tablet",
      token_hash: `removed-${tablet.id}`,
      removed_at: START,
    });
  });

  it("gives its browser a new identity and a code", () => {
    const { db, token, options } = setupRemoved();

    const next = readDeviceSession(db, token, options);

    expect(next.token).not.toBe(token);
    expect(next.session.status).toBe("pending");
  });
});

describe("wrong codes", () => {
  function guess(fixture: ReturnType<typeof setup>, times: number) {
    for (let i = 0; i < times; i += 1) {
      expect(() => fixture.register(WRONG_CODE, fixture.bob.nameId)).toThrow(CodeInvalidError);
    }
  }

  function retryAfterOf(attempt: () => unknown): number {
    try {
      attempt();
    } catch (error: unknown) {
      if (error instanceof CodeAttemptsError) {
        return error.retryAfterSeconds;
      }
      throw error;
    }
    throw new Error("expected the attempt to be refused");
  }

  it("refuses the eleventh attempt within 10 minutes, even with a right code", () => {
    const fixture = setup();
    guess(fixture, 10);
    fixture.setTime("2026-05-01T08:03:00.000Z");
    const { code, token } = fixture.waitingDevice();

    expect(retryAfterOf(() => fixture.register(code, fixture.bob.nameId))).toBe(420);
    expect(() => fixture.authenticate(token)).toThrow(DeviceUnregisteredError);
  });

  it("lifts the block 10 minutes after the first wrong code", () => {
    const fixture = setup();
    guess(fixture, 1);
    fixture.setTime("2026-05-01T08:09:00.000Z");
    guess(fixture, 9);
    fixture.setTime("2026-05-01T08:09:59.500Z");
    expect(retryAfterOf(() => fixture.register(WRONG_CODE, fixture.bob.nameId))).toBe(1);

    fixture.setTime("2026-05-01T08:10:00.000Z");

    const { code } = fixture.waitingDevice();
    expect(fixture.register(code, fixture.bob.nameId).label).toBe("Kitchen tablet");
  });

  it("counts each admin device on its own", () => {
    const fixture = setup();
    const other = registerTestDevice(fixture.db, { name: "alice", label: "Alice's phone" });
    guess(fixture, 10);

    const { code } = fixture.waitingDevice();

    expect(fixture.register(code, fixture.bob.nameId, "Phone", other).label).toBe("Phone");
  });

  it("does not count a missing or disabled name", () => {
    const fixture = setup();
    for (let i = 0; i < 20; i += 1) {
      expect(() => fixture.register(WRONG_CODE, 99)).toThrow(NameUnavailableError);
    }

    guess(fixture, 10);
  });
});

describe("admin log", () => {
  it("records each action with who, what and when, newest first", () => {
    const { add, update, register, waitingDevice, db, alice, options, setTime } = setup();
    const carol = add("carol");
    update(carol.id, { isDisabled: true });
    update(carol.id, { isDisabled: false });
    update(carol.id, { isAdmin: true });
    update(carol.id, { isAdmin: false });
    const device = register(waitingDevice().code, carol.id);
    setTime("2026-05-01T09:00:00.000Z");
    removeDevice(db, alice.deviceId, device.id, options);

    expect(logOf(db)).toEqual([
      ["alice", "device_removed", "Kitchen tablet"],
      ["alice", "device_registered", "Kitchen tablet to carol"],
      ["alice", "admin_removed", "carol"],
      ["alice", "admin_given", "carol"],
      ["alice", "name_enabled", "carol"],
      ["alice", "name_disabled", "carol"],
      ["alice", "name_added", "carol"],
    ]);
    expect(readOverview(db).log[0].at).toBe("2026-05-01T09:00:00.000Z");
  });

  it("reads a registration and removal the same after the device and name are gone", () => {
    const { db, alice, bob, options, register, waitingDevice, update } = setup();
    const device = register(waitingDevice().code, bob.nameId);
    const [registration] = readOverview(db).log;

    removeDevice(db, alice.deviceId, device.id, options);
    update(bob.nameId, { isDisabled: true });

    expect(logOf(db)).toEqual([
      ["alice", "name_disabled", "bob"],
      ["alice", "device_removed", "Kitchen tablet"],
      ["alice", "device_registered", "Kitchen tablet to bob"],
    ]);
    expect(readOverview(db).log[2]).toEqual(registration);
  });

  it("reads entries from before the upgrade as they were", () => {
    const db = new Database(":memory:");
    applySchema(db, MIGRATIONS.slice(0, 2));
    db.exec("INSERT INTO names (name) VALUES ('alice'), ('bob')");
    const insert = db.prepare("INSERT INTO admin_log (actor, action, target, at) VALUES (?, ?, ?, ?)");
    insert.run("alice", "device_registered", "Kitchen tablet to bob", START);
    insert.run("alice", "device_removed", "Kitchen tablet", START);
    insert.run("alice", "device_removed", "Old laptop", START);
    const before = db.prepare("SELECT * FROM admin_log ORDER BY id DESC").all();

    applySchema(db);

    expect(readOverview(db).log).toEqual(before);
    expect(readOverview(db).names.flatMap((name) => name.devices)).toEqual([]);
  });

  it("stores nothing for a change to the state a name already has", () => {
    const { update, alice, bob, db } = setup();

    update(bob.nameId, { isDisabled: false });
    update(bob.nameId, { isAdmin: false });
    update(alice.nameId, { isAdmin: true });

    expect(logOf(db)).toEqual([]);
  });

  it("returns the newest 50 entries", () => {
    const { add, db } = setup();
    for (let n = 0; n < 51; n += 1) {
      add(`mock-${n}`);
    }

    const { log } = readOverview(db);

    expect(log).toHaveLength(50);
    expect(log[0].target).toBe("mock-50");
  });

  it("undoes the change when its log row cannot be written", () => {
    const { add, update, register, waitingDevice, bob, alice, db, options } = setup();
    const { code, token } = waitingDevice();
    db.exec(
      `CREATE TRIGGER fail_log BEFORE INSERT ON admin_log
       BEGIN SELECT RAISE(ABORT, 'log failed'); END;`,
    );
    const before = readOverview(db);

    expect(() => add("carol")).toThrow(/log failed/);
    expect(() => update(bob.nameId, { isDisabled: true })).toThrow(/log failed/);
    expect(() => register(code, bob.nameId)).toThrow(/log failed/);
    expect(() => removeDevice(db, alice.deviceId, bob.deviceId, options)).toThrow(/log failed/);

    expect(readOverview(db)).toEqual(before);
    expect(readDeviceSession(db, token, options).session.status).toBe("pending");
  });
});

describe("colours of new names", () => {
  it("gives a new name the first colour no name holds", () => {
    const { add, db, alice } = setup();
    db.prepare("INSERT INTO names_to_colours (name_id, colour_id) SELECT n.id, c.colour_id FROM names n, colours c WHERE c.colour = 'blue' AND n.id = ?").run(alice.nameId);
    db.prepare("INSERT INTO names_to_colours (name_id, colour_id) SELECT n.id, c.colour_id FROM names n, colours c WHERE c.colour = 'coral' AND n.name = 'bob'").run();

    expect(add("carol").colour).toBe("purple");
    expect(add("dave").colour).toBe("lime");
  });

  it("gives no colour when all twelve are held", () => {
    const { add } = setup();
    for (let n = 1; n <= 12; n += 1) {
      add(`mock${n}`);
    }

    expect(add("mock13").colour).toBeNull();
  });

  it("lists each name's colour in the session and the overview", () => {
    const { add, db, alice, state } = setup();
    const carol = add("carol");
    const session = state(alice.token);

    expect(readOverview(db).names.map((entry) => entry.colour)).toEqual([null, null, carol.colour]);
    expect(session.status === "registered" && session.names.map((entry) => entry.colour)).toEqual([
      null,
      null,
      "blue",
    ]);
  });
});

describe("a person changes their own profile", () => {
  const own = (fixture: ReturnType<typeof setup>, update: Parameters<typeof updateOwnProfile>[2]) =>
    updateOwnProfile(fixture.db, fixture.bob.deviceId, update, fixture.options);
  const nameOf = (db: Db, id: number) =>
    db.prepare("SELECT name FROM names WHERE id = ?").pluck().get(id);

  it("renames the person without the admin right and logs old and new name", () => {
    const fixture = setup();

    own(fixture, { name: "Bobby" });

    expect(nameOf(fixture.db, fixture.bob.nameId)).toBe("Bobby");
    expect(logOf(fixture.db)[0]).toEqual(["Bobby", "name_renamed", "bob to Bobby"]);
  });

  it("keeps each rename entry reading the same after a later rename", () => {
    const fixture = setup();

    own(fixture, { name: "Bobby" });
    own(fixture, { name: "Rob" });

    expect(logOf(fixture.db).slice(0, 2)).toEqual([
      ["Rob", "name_renamed", "Bobby to Rob"],
      ["Rob", "name_renamed", "bob to Bobby"],
    ]);
  });

  it("allows a change of case only", () => {
    const fixture = setup();

    own(fixture, { name: "Bob" });

    expect(nameOf(fixture.db, fixture.bob.nameId)).toBe("Bob");
  });

  it("refuses a name another person has, in any case, and changes nothing", () => {
    const fixture = setup();
    const before = logOf(fixture.db);

    expect(() => own(fixture, { name: "ALICE" })).toThrow(NameTakenError);

    expect(nameOf(fixture.db, fixture.bob.nameId)).toBe("bob");
    expect(logOf(fixture.db)).toEqual(before);
  });

  it("writes no log entry when the name is the same letter for letter", () => {
    const fixture = setup();

    own(fixture, { name: "bob" });

    expect(logOf(fixture.db)).toEqual([]);
  });

  it("sets a free colour and logs nothing", () => {
    const fixture = setup();

    own(fixture, { colour: "teal" });

    expect(fixture.db.prepare("SELECT c.colour FROM names n JOIN names_to_colours nc ON nc.name_id = n.id JOIN colours c ON c.colour_id = nc.colour_id WHERE n.name = 'bob'").pluck().get()).toBe("teal");
    expect(logOf(fixture.db)).toEqual([]);
  });

  it("refuses a colour another person holds and lists the taken colours", () => {
    const fixture = setup();
    fixture.db.prepare("INSERT INTO names_to_colours (name_id, colour_id) SELECT n.id, c.colour_id FROM names n, colours c WHERE c.colour = 'red' AND n.name = 'alice'").run();
    fixture.db.prepare("INSERT INTO names_to_colours (name_id, colour_id) SELECT n.id, c.colour_id FROM names n, colours c WHERE c.colour = 'blue' AND n.name = 'bob'").run();

    const attempt = () => own(fixture, { colour: "red" });

    expect(attempt).toThrow(ColourTakenError);
    expect(attempt).toThrow(expect.objectContaining({ takenColours: ["red"] }));
  });

  it("accepts the colour the person already holds", () => {
    const fixture = setup();
    fixture.db.prepare("INSERT INTO names_to_colours (name_id, colour_id) SELECT n.id, c.colour_id FROM names n, colours c WHERE c.colour = 'blue' AND n.name = 'bob'").run();

    expect(() => own(fixture, { colour: "blue" })).not.toThrow();
  });

  it("leaves the name alone when the colour in the same request is refused", () => {
    const fixture = setup();
    fixture.db.prepare("INSERT INTO names_to_colours (name_id, colour_id) SELECT n.id, c.colour_id FROM names n, colours c WHERE c.colour = 'red' AND n.name = 'alice'").run();

    expect(() => own(fixture, { name: "Bobby", colour: "red" })).toThrow(ColourTakenError);

    expect(nameOf(fixture.db, fixture.bob.nameId)).toBe("bob");
    expect(logOf(fixture.db)).toEqual([]);
  });

  it("refuses a device whose name is disabled", () => {
    const fixture = setup();
    fixture.update(fixture.bob.nameId, { isDisabled: true });

    expect(() => own(fixture, { name: "Bobby" })).toThrow(DeviceBlockedError);
  });
});
