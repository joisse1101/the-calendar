import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DEVICE_COOKIE, createApp } from "./app.js";
import { openDatabase, type Db } from "./db.js";

const PAGE = new URL("../../wiki/deployment/adding-an-admin.md", import.meta.url);
/** The one line of the page's script that the reader edits, and that scripts/smoke_pi.sh fills in. */
const PLACEHOLDERS = "('alice', 'ABC-234', 'alice laptop')";

function readPageScript(): string {
  const blocks = [...readFileSync(PAGE, "utf8").matchAll(/^```sql\r?\n([\s\S]*?)^```/gm)];
  expect(blocks).toHaveLength(1);
  return blocks[0][1];
}

function quote(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

/** Runs the page's script with the reader's values and returns what `sqlite3` would print. */
function runPageScript(db: Db, name: string, code: string, label: string): string[] {
  const script = readPageScript();
  expect(script.split(PLACEHOLDERS)).toHaveLength(2);
  const values = `(${[name, code, label].map(quote).join(", ")})`;
  const statements = script
    .replace(PLACEHOLDERS, () => values)
    .split(/;\s*$/m)
    .map((statement) => statement.trim())
    .filter(Boolean);

  const printed: string[] = [];
  for (const statement of statements) {
    const prepared = db.prepare(statement);
    if (prepared.reader) {
      printed.push(String(prepared.pluck().get()));
    } else {
      prepared.run();
    }
  }
  return printed;
}

async function askForState(db: Db, token?: string) {
  const headers = new Headers({ "content-type": "application/json" });
  if (token) {
    headers.set("cookie", `${DEVICE_COOKIE}=${token}`);
  }
  const response = await createApp(db).request("/api/device/session", { method: "POST", headers });
  const cookie = response.headers.get("set-cookie") ?? "";
  return {
    token: cookie.slice(`${DEVICE_COOKIE}=`.length, cookie.indexOf(";")),
    session: (await response.json()) as { status: string; code: string; isAdmin?: boolean },
  };
}

/** A code as a reader might type it: small letters with the hyphen. */
function asTyped(code: string): string {
  return `${code.slice(0, 3)}-${code.slice(3)}`.toLowerCase();
}

describe("the SQL on the adding-an-admin page", () => {
  it("registers the waiting device under a new admin name", async () => {
    const db = openDatabase(":memory:");
    const { token, session } = await askForState(db);

    const printed = runPageScript(db, "alice", asTyped(session.code), "alice's laptop");

    expect(printed).toEqual(["names added or updated: 1", "devices registered: 1"]);
    expect((await askForState(db, token)).session).toMatchObject({
      status: "registered",
      name: "alice",
      isAdmin: true,
    });
    expect(db.prepare("SELECT label FROM devices").get()).toEqual({ label: "alice's laptop" });
  });

  it("changes no device when it is run again", async () => {
    const db = openDatabase(":memory:");
    const { session } = await askForState(db);
    runPageScript(db, "alice", session.code, "alice laptop");

    const printed = runPageScript(db, "alice", session.code, "another label");

    expect(printed).toEqual(["names added or updated: 1", "devices registered: 0"]);
    expect(db.prepare("SELECT count(*) AS n FROM names").get()).toEqual({ n: 1 });
    expect(db.prepare("SELECT label FROM devices").get()).toEqual({ label: "alice laptop" });
  });

  it("makes an existing disabled name an enabled admin, whatever its case", () => {
    const db = openDatabase(":memory:");
    db.prepare("INSERT INTO names (name, is_disabled) VALUES ('bob', 1)").run();

    const printed = runPageScript(db, "Bob", "", "bob phone");

    expect(printed).toEqual(["names added or updated: 1", "devices registered: 0"]);
    expect(db.prepare("SELECT name, is_admin, is_disabled FROM names").all()).toEqual([
      { name: "bob", is_admin: 1, is_disabled: 0 },
    ]);
  });

  it("drops spaces around a typed name and label, so no second name is made", async () => {
    const db = openDatabase(":memory:");
    db.prepare("INSERT INTO names (name) VALUES ('bob')").run();
    const { session } = await askForState(db);

    const printed = runPageScript(db, "  bob ", session.code, " bob phone  ");

    expect(printed).toEqual(["names added or updated: 1", "devices registered: 1"]);
    expect(db.prepare("SELECT name, is_admin FROM names").all()).toEqual([{ name: "bob", is_admin: 1 }]);
    expect(db.prepare("SELECT label FROM devices").get()).toEqual({ label: "bob phone" });
  });

  it("leaves a device waiting when its code has expired", async () => {
    const db = openDatabase(":memory:");
    const { session } = await askForState(db);
    db.prepare("UPDATE devices SET code_expires_at = ?").run(new Date(Date.now() - 1000).toISOString());

    const printed = runPageScript(db, "alice", session.code, "alice laptop");

    expect(printed).toEqual(["names added or updated: 1", "devices registered: 0"]);
    expect(db.prepare("SELECT name_id FROM devices").get()).toEqual({ name_id: null });
  });
});
