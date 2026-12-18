/* eslint-disable @typescript-eslint/no-require-imports */
const { spawn } = require("node:child_process");
const { rm } = require("node:fs/promises");
const { setTimeout: delay } = require("node:timers/promises");
const port = process.env.TRIPPILOT_E2E_PORT ?? "3111";
if (!/^\d{4,5}$/.test(port)) throw new Error("Use a numeric test port.");
const site = "http://127.0.0.1:" + port;
const database = "e2e-" + process.pid + ".db";
const server = spawn(process.execPath, ["tests/serve-e2e.cjs"], {
  stdio: "inherit",
  env: {
    ...process.env,
    SITE_URL: site,
    DATABASE_URL: "file:./" + database,
    TRIPPILOT_DISABLE_UPSTREAM: "1",
  },
});
const serverDone = new Promise((resolve) => server.once("close", resolve));
async function main() {
  for (let attempt = 0; attempt < 60; attempt++) {
    if (server.exitCode !== null)
      throw new Error("Test server exited during startup.");
    const ready = await fetch(site, { signal: AbortSignal.timeout(1500) })
      .then((response) => response.ok)
      .catch(() => false);
    if (ready) {
      const suite = spawn(
        process.execPath,
        ["node_modules/playwright/cli.js", "test", ...process.argv.slice(2)],
        {
          stdio: "inherit",
          env: {
            ...process.env,
            TRIPPILOT_E2E_URL: site,
            TRIPPILOT_E2E_TEST_DATABASE: database,
          },
        },
      );
      return new Promise((resolve, reject) => {
        suite.once("error", reject);
        suite.once("close", (status) => resolve(status ?? 1));
      });
    }
    await delay(500);
  }
  throw new Error("Test server did not start.");
}
main()
  .then((status) => {
    process.exitCode = status;
  })
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    server.kill();
    await serverDone;
    for (const suffix of ["", "-shm", "-wal", "-journal"]) {
      await rm("prisma/" + database + suffix, { force: true });
    }
  });
