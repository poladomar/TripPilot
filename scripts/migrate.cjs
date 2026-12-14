/* eslint-disable @typescript-eslint/no-require-imports */
const { spawnSync } = require("node:child_process");
const { closeSync, existsSync, openSync } = require("node:fs");
const { join, resolve } = require("node:path");
const { fileURLToPath } = require("node:url");

const root = join(__dirname, "..");
const envFile = join(root, ".env");
if (existsSync(envFile)) process.loadEnvFile(envFile);

const connection = process.env.DATABASE_URL;
if (connection?.startsWith("file:") && !connection.includes(":memory:")) {
  const location = connection.split(/[?#]/, 1)[0];
  const database = location.startsWith("file://")
    ? fileURLToPath(location)
    : resolve(root, "prisma", decodeURIComponent(location.slice(5)));
  if (!existsSync(database)) {
    // An empty SQLite file lets Prisma's Windows schema engine run the first migration.
    try {
      closeSync(openSync(database, "wx"));
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
    }
  }
}

const result = spawnSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], {
  cwd: root,
  stdio: "inherit",
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
