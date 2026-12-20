import { serve, type ServerType } from "@hono/node-server";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { createCameraFeed } from "./cameraFeed.js";
import { openDatabase } from "./db.js";
import { createRateLimit } from "./rateLimit.js";

export const DEFAULT_DATABASE_FILE = "data/calendar.db";
export const DEFAULT_PORT = 3000;

/**
 * Opens the database named by DATABASE_FILE and listens on PORT. With WEB_DIR set it also serves
 * the built web page from that folder. With CAMERA_FEED set it serves the camera folder's footage. Nothing runs on import.
 */
export function start(env: NodeJS.ProcessEnv = process.env): ServerType {
  const databaseFile = env.DATABASE_FILE || DEFAULT_DATABASE_FILE;
  const port = env.PORT ? Number(env.PORT) : DEFAULT_PORT;
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`PORT must be a whole number from 0 to 65535, got "${env.PORT}"`);
  }
  const webDir = env.WEB_DIR || undefined;
  if (webDir && !existsSync(join(webDir, "index.html"))) {
    throw new Error(`WEB_DIR must be a built web page, found no index.html in "${webDir}"`);
  }
  mkdirSync(dirname(databaseFile), { recursive: true });
  const middleware = createRateLimit({ trustedProxy: env.TRUSTED_PROXY === "true" });
  // The folder need not exist yet: an unreadable feed is reported when it is asked for.
  const cameraFeed = env.CAMERA_FEED ? createCameraFeed(env.CAMERA_FEED) : undefined;
  const app = createApp(openDatabase(databaseFile), { middleware, webDir, cameraFeed });
  return serve({ fetch: app.fetch, port }, (info) => {
    console.log(JSON.stringify({ level: "info", event: "listening", port: info.port }));
  });
}

const isMainModule =
  process.argv[1] !== undefined && fileURLToPath(import.meta.url) === resolve(process.argv[1]);

if (isMainModule) {
  start();
}
