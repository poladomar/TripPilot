/* eslint-disable @typescript-eslint/no-require-imports */
const { DatabaseSync } = require("node:sqlite");
const { readFileSync } = require("node:fs");
const { spawnSync } = require("node:child_process");

const match = /^file:\.\/(e2e-[0-9]+\.db)$/.exec(
  process.env.DATABASE_URL ?? "",
);
if (!match) throw new Error("Tests require an isolated SQLite file.");
const db = new DatabaseSync("prisma/" + match[1]);
db.exec(
  readFileSync("prisma/migrations/20261207000000_init/migration.sql", "utf8"),
);
db.close();

const seed = spawnSync(process.execPath, ["prisma/seed.cjs"], {
  stdio: "inherit",
});
if (seed.status !== 0) process.exit(seed.status ?? 1);
process.argv = [
  process.execPath,
  "next",
  "start",
  "--hostname",
  "127.0.0.1",
  "--port",
  new URL(process.env.SITE_URL).port,
];
require("next/dist/bin/next");
