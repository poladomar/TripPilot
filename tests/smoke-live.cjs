/* eslint-disable @typescript-eslint/no-require-imports */
const { spawn } = require("node:child_process");
const { rm } = require("node:fs/promises");
const origin = "http://127.0.0.1:3101";
const database = "e2e-" + process.pid + ".db";
const server = spawn(process.execPath, ["tests/serve-e2e.cjs"], {
  stdio: "inherit",
  env: { ...process.env, SITE_URL: origin, DATABASE_URL: "file:./" + database },
});
const stopped = new Promise((resolve) => server.once("close", resolve));
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function main() {
  for (let attempt = 0; attempt < 30; attempt++) {
    if (
      await fetch(origin)
        .then((response) => response.ok)
        .catch(() => false)
    )
      break;
    await pause(500);
  }
  const point = "latitude=38.722&longitude=-9.139";
  const checks = [
    [
      "Geocoding",
      "type=search&q=Lisbon",
      (data) =>
        Array.isArray(data) && data.some((city) => city.name === "Lisbon"),
    ],
    [
      "Weather",
      "type=weather&" + point,
      (data) =>
        typeof data.current?.temperature_2m === "number" &&
        data.daily?.time?.length > 0,
    ],
    [
      "Attractions",
      "type=attractions&" + point,
      (data) =>
        Array.isArray(data) &&
        data.length > 0 &&
        typeof data[0].title === "string",
    ],
    [
      "Currency",
      "type=exchange&from=EUR&to=USD",
      (data) => typeof data.rate === "number" && typeof data.date === "string",
    ],
  ];
  await Promise.all(
    checks.map(async ([name, query, valid]) => {
      try {
        const response = await fetch(origin + "/api/travel?" + query, {
          signal: AbortSignal.timeout(28000),
        });
        const passed = response.ok && valid(await response.json());
        console.log(
          name +
            " HTTP " +
            response.status +
            (passed ? " with validated live data" : " failed"),
        );
        if (!passed) process.exitCode = 1;
      } catch (error) {
        console.error(name, error.message);
        process.exitCode = 1;
      }
    }),
  );
}
main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    server.kill();
    await stopped;
    for (const suffix of ["", "-shm", "-wal", "-journal"]) {
      await rm("prisma/" + database + suffix, { force: true });
    }
  });
