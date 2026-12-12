import { serve, type ServerType } from "@hono/node-server";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { openDatabase } from "./db.js";
import { createRateLimit } from "./rateLimit.js";

export const DEFAULT_DATABASE_FILE = "data/calendar.db";
export const DEFAULT_PORT = 3000;

/** Opens the database named by DATABASE_FILE and listens on PORT. Nothing runs on import. */
export function start(env: NodeJS.ProcessEnv = process.env): ServerType {
  const databaseFile = env.DATABASE_FILE || DEFAULT_DATABASE_FILE;
  const port = env.PORT ? Number(env.PORT) : DEFAULT_PORT;
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`PORT must be a whole number from 0 to 65535, got "${env.PORT}"`);
  }
  mkdirSync(dirname(databaseFile), { recursive: true });
  const middleware = createRateLimit({ trustedProxy: env.TRUSTED_PROXY === "true" });
  const app = createApp(openDatabase(databaseFile), { middleware });
  return serve({ fetch: app.fetch, port }, (info) => {
    console.log(JSON.stringify({ level: "info", event: "listening", port: info.port }));
  });
}

const isMainModule =
  process.argv[1] !== undefined && fileURLToPath(import.meta.url) === resolve(process.argv[1]);

if (isMainModule) {
  start();
}
