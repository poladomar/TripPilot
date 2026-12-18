/* eslint-disable @typescript-eslint/no-require-imports */
const { DatabaseSync } = require("node:sqlite");
const { readdirSync, readFileSync } = require("node:fs");
const { spawnSync } = require("node:child_process");

const match = /^file:\.\/(e2e-[0-9]+\.db)$/.exec(
  process.env.DATABASE_URL ?? "",
);
if (!match) throw new Error("Tests require an isolated SQLite file.");
const db = new DatabaseSync("prisma/" + match[1]);
for (const migration of readdirSync("prisma/migrations", {
  withFileTypes: true,
})
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort()) {
  db.exec(readFileSync(`prisma/migrations/${migration}/migration.sql`, "utf8"));
}
if (process.env.TRIPPILOT_DISABLE_UPSTREAM === "1") {
  const cache = db.prepare(
    "INSERT INTO ApiCache (key,value,expiresAt,updatedAt) VALUES (?,?,?,?)",
  );
  const until = new Date(Date.now() + 86400000).toISOString();
  const now = new Date().toISOString();
  for (const [key, rates] of [
    ["rate:EUR:USD", { USD: 1.15 }],
    ["rate:USD:EUR", { EUR: 0.87 }],
  ]) {
    cache.run(key, JSON.stringify({ date: "2026-12-11", rates }), until, now);
  }
  cache.run(
    "attractions:v2:41.389,2.159",
    JSON.stringify({
      elements: [
        {
          type: "node",
          id: 1001,
          lat: 41.39,
          lon: 2.162,
          tags: { name: "Fixture museum", tourism: "museum" },
        },
        {
          type: "node",
          id: 1002,
          lat: 41.4,
          lon: 2.167,
          tags: { name: "Fixture garden", leisure: "garden" },
        },
      ],
    }),
    until,
    now,
  );
}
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
