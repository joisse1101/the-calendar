import type { Db } from "../db.js";
import { DEVICE_COOKIE } from "../app.js";
import { hashToken } from "../devices.js";

export interface TestDevice {
  deviceId: number;
  nameId: number;
  token: string;
  /** Value for the request's `cookie` header. */
  cookie: string;
}

let nextToken = 1;

/** Registers a device under `name`, adding the name with the given admin right when it is new. */
export function registerTestDevice(
  db: Db,
  options: { name?: string; isAdmin?: boolean; label?: string } = {},
): TestDevice {
  const { name = "alice", isAdmin = false, label = "Test device" } = options;
  db.prepare("INSERT OR IGNORE INTO names (name, is_admin) VALUES (?, ?)").run(name, isAdmin ? 1 : 0);
  const { id: nameId } = db.prepare("SELECT id FROM names WHERE name = ?").get(name) as {
    id: number;
  };
  const token = `mock-token-${nextToken}`;
  nextToken += 1;
  const result = db
    .prepare("INSERT INTO devices (token_hash, name_id, label) VALUES (?, ?, ?)")
    .run(hashToken(token), nameId, label);
  return {
    deviceId: Number(result.lastInsertRowid),
    nameId,
    token,
    cookie: `${DEVICE_COOKIE}=${token}`,
  };
}

interface Requester {
  request: (path: string, init?: RequestInit) => Response | Promise<Response>;
}

/** The app as that device sees it: every request carries its cookie. */
export function asDevice(app: Requester, device: TestDevice) {
  return {
    request: async (path: string, init: RequestInit = {}): Promise<Response> => {
      const headers = new Headers(init.headers);
      headers.set("cookie", device.cookie);
      return app.request(path, { ...init, headers });
    },
  };
}
