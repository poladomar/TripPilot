/* eslint-disable @typescript-eslint/no-require-imports */
const { spawn, spawnSync } = require("node:child_process");
const { mkdir } = require("node:fs/promises");
const { join } = require("node:path");
const { setTimeout: delay } = require("node:timers/promises");
const { chromium, devices } = require("playwright");

const root = join(__dirname, "..");
const figures = join(root, "docs/figures");
const origin = "http://127.0.0.1:3118";
const env = { ...process.env, SITE_URL: origin, DATABASE_URL: "file:./trippilot-coursework-demo.db" };
const launchOptions = process.env.TRIPPILOT_BROWSER ? { executablePath: process.env.TRIPPILOT_BROWSER } : {};

async function start() {
  const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", "3118"], { cwd: root, env, stdio: "inherit" });
  const done = new Promise((resolve) => server.once("close", resolve));
  for (let attempt = 0; attempt < 60; attempt++) {
    if (server.exitCode !== null) throw new Error("The demo server exited");
    if (await fetch(origin, { signal: AbortSignal.timeout(1400) }).then((response) => response.ok).catch(() => false)) return { server, done };
    await delay(350);
  }
  server.kill();
  await done;
  throw new Error("The demo server did not start");
}

async function stop(runtime) {
  if (!runtime) return;
  runtime.server.kill();
  await runtime.done;
}

const diagram = (nodes, edges, height) => `<svg xmlns="http://www.w3.org/2000/svg" width="1150" height="${height}" viewBox="0 0 1150 ${height}" role="img">
  <defs><marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 10 5 0 10z" fill="#648078"/></marker></defs>
  <rect width="1150" height="${height}" fill="#f7faf6" rx="20"/>
  ${edges.map(([path, label, x, y]) => `<path d="${path}" fill="none" stroke="#648078" stroke-width="2.5" marker-end="url(#arrow)"/>${label ? `<text x="${x}" y="${y}" fill="#345a50" font-size="16" font-family="Arial" text-anchor="middle">${label}</text>` : ""}`).join("")}
  ${nodes.map(([x, y, w, heading, detail]) => `<g><rect x="${x}" y="${y}" width="${w}" height="77" rx="13" fill="#fff" stroke="#71948a" stroke-width="1.7"/><text x="${x + w / 2}" y="${y + 31}" font-family="Arial" font-weight="700" font-size="22" fill="#17463a" text-anchor="middle">${heading}</text><text x="${x + w / 2}" y="${y + 57}" font-family="Arial" font-size="15" fill="#425c54" text-anchor="middle">${detail}</text></g>`).join("")}
</svg>`;

async function diagrams(browser) {
  const page = await browser.newPage({ viewport: { width: 1150, height: 610 } });
  const architecture = diagram([
    [35, 155, 215, "Browser", "React and Leaflet"], [348, 155, 245, "Next.js App Router", "Pages and request handlers"],
    [695, 48, 260, "Trip and account logic", "Zod and Server Actions"], [695, 250, 260, "Provider clients", "Validation and limits"],
    [695, 415, 260, "External travel data", "Weather, places and rates"], [997, 155, 128, "SQLite", "Via Prisma"],
    [35, 415, 215, "Map tiles", "OpenStreetMap"],
  ], [
    ["M250 192 H348", "", 0, 0], ["M593 174 H636 V86 H695", "", 0, 0], ["M593 218 H636 V288 H695", "", 0, 0],
    ["M955 86 H1062 V155", "writes", 1035, 76], ["M955 288 H1062 V232", "cache", 1007, 277],
    ["M825 327 V415", "HTTPS", 868, 378], ["M143 232 V415", "Attributed tiles", 218, 350],
  ], 540);
  const database = diagram([
    [34, 214, 146, "User", "Account owner"], [36, 34, 146, "Session", "Token digest"], [34, 408, 146, "Preferences", "Zone and currency"],
    [292, 214, 162, "Trip", "Owner and dates"], [292, 34, 162, "Favorite", "User and city"], [564, 34, 176, "Destination", "Catalog entry"],
    [566, 188, 176, "ItineraryDay", "Date within trip"], [933, 188, 184, "Activity", "Time and origin"],
    [566, 304, 176, "Expense", "Original and rate"], [933, 304, 184, "ChecklistItem", "Packing status"],
    [566, 420, 176, "SavedPlace", "Trip coordinates"], [933, 420, 184, "TripShare", "Digest and expiry"],
    [292, 408, 162, "TripUndo", "Latest revision"], [292, 526, 162, "ApiCache", "Provider response"], [933, 526, 184, "BudgetAllocation", "Category percent"],
  ], [
    ["M107 214 V111", "", 0, 0], ["M107 291 V408", "", 0, 0], ["M180 252 H292", "owns", 238, 241],
    ["M180 232 H232 V72 H292", "", 0, 0], ["M454 72 H564", "", 0, 0], ["M454 230 H566", "", 0, 0],
    ["M742 226 H933", "contains", 841, 214], ["M454 252 H513 V342 H566", "", 0, 0], ["M513 342 V458 H566", "", 0, 0],
    ["M373 291 V408", "", 0, 0], ["M454 273 H487 V280 H868 V342 H933", "", 0, 0],
    ["M868 342 V458 H933", "", 0, 0], ["M868 458 V564 H933", "", 0, 0],
  ], 625);
  for (const [name, svg] of [["architecture", architecture], ["database", database]]) {
    await page.setContent(`<body style="margin:0">${svg}</body>`);
    await page.locator("svg").screenshot({ path: join(figures, `${name}.png`) });
  }
  await page.close();
}

async function capture(browser) {
  const desktop = await browser.newContext({ baseURL: origin, viewport: { width: 1280, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  const page = await desktop.newPage();
  async function shot(target, name, section, isolate = false) {
    if (section) await target.locator(section).evaluate((element) => element.scrollIntoView({ block: "start" }));
    else await target.evaluate(() => window.scrollTo(0, 0));
    await target.evaluate(async () => {
      await Promise.all([...document.images].filter((image) => {
        const area = image.getBoundingClientRect(); return area.bottom > 0 && area.top < innerHeight;
      }).map((image) => Promise.race([image.decode().catch(() => undefined), new Promise((resolve) => setTimeout(resolve, 2000))])));
    });
    let clip;
    if (isolate) {
      const { x, y, width, height } = await target.locator(section).boundingBox();
      const viewport = target.viewportSize();
      clip = { x: x - 12, y: Math.max(0, y - 10), width: width + 24, height: Math.min(height + 22, viewport.height - y) };
    }
    await target.screenshot({ path: join(figures, `${name}.png`), animations: "disabled", scale: "css", clip });
  }
  await page.goto("/"); await page.getByRole("heading", { level: 1 }).waitFor(); await shot(page, "home");
  await page.goto("/register"); await page.getByRole("heading", { name: "Create your account" }).waitFor(); await shot(page, "register");
  await page.goto("/login"); await page.getByRole("heading", { name: "Log in" }).waitFor(); await shot(page, "login");
  await page.getByRole("textbox", { name: "Email", exact: true }).fill("demo@trippilot.example");
  await page.getByLabel("Password", { exact: true }).fill("trippilot-demo-only");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await page.getByRole("heading", { name: "Welcome, Demo Traveler" }).waitFor(); await shot(page, "dashboard");
  await page.goto("/destinations?country=Spain"); await page.getByRole("heading", { name: "Barcelona, Spain" }).waitFor(); await shot(page, "explore");
  const attractions = await page.request.get("/api/travel?type=attractions&latitude=41.38879&longitude=2.15899", { timeout: 29000 }).catch(() => undefined);
  if (attractions?.ok()) console.log(`Barcelona live attraction check returned ${(await attractions.json()).length} places.`);
  const template = "/trips/new?" + new URLSearchParams({ destination: "Barcelona, Spain", latitude: "41.38879", longitude: "2.15899" });
  await page.goto(template); await page.getByRole("combobox", { name: "Find a city" }).waitFor();
  await page.getByLabel("Departure location").fill("Riga Airport");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  const today = new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10);
  const last = new Date(Date.now() + 6 * 86400000).toISOString().slice(0, 10);
  await page.getByLabel("Start date").fill(today);
  await page.getByLabel("End date").fill(last);
  await shot(page, "wizard");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Museums", { exact: true }).check();
  await page.getByRole("button", { name: "Create trip", exact: true }).click();
  await page.getByRole("heading", { name: "Day-by-day itinerary" }).waitFor();
  await page.getByRole("region", { name: "Interactive trip map" }).waitFor();
  const generated = page.url();
  await shot(page, "itinerary", "#itinerary");
  const demo = "/trips/coursework-barcelona-demo";
  await page.goto(demo);
  await page.getByRole("region", { name: "Interactive trip map" }).waitFor();
  await page.getByRole("combobox", { name: "Itinerary day", exact: true }).selectOption({ index: 1 });
  await page.getByText(/Approximate straight-line distance|OSRM road or path route/).waitFor();
  await shot(page, "map", "#trip-map");
  await page.setViewportSize({ width: 1280, height: 1160 });
  await page.locator("#budget .chart svg").first().waitFor();
  await shot(page, "budget", "#budget", true);
  await shot(page, "checklist", "#checklist", true);
  const phone = await browser.newContext({ ...devices["iPhone 13"], baseURL: origin, storageState: await desktop.storageState(), colorScheme: "dark", reducedMotion: "reduce" });
  const touch = await phone.newPage();
  await touch.goto(demo); await touch.getByRole("heading", { name: "Barcelona, Spain" }).waitFor(); await shot(touch, "mobile");
  await phone.close();
  return { page, generated };
}

async function main() {
  await mkdir(figures, { recursive: true });
  const seeded = spawnSync(process.execPath, ["scripts/demo.cjs"], { cwd: root, env, stdio: "inherit" });
  if (seeded.status !== 0) throw new Error("Demonstration seed failed");
  let runtime, browser;
  try {
    runtime = await start();
    browser = await chromium.launch(launchOptions);
    await diagrams(browser);
    const { page, generated } = await capture(browser);
    await stop(runtime); runtime = undefined;
    runtime = await start();
    await page.goto(generated);
    await page.getByRole("heading", { name: "Day-by-day itinerary" }).waitFor();
    await page.getByText("From Riga Airport", { exact: true }).waitFor();
    const pdf = await page.request.get(generated + "/export?format=pdf&section=itinerary");
    if (!pdf.ok() || !(await pdf.body()).subarray(0, 4).equals(Buffer.from("%PDF"))) throw new Error("PDF was not available after restart");
    for (const width of [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      for (const path of ["/dashboard", generated, "/dashboard/profile"]) {
        await page.goto(path);
        await page.getByRole("heading", { level: 1 }).waitFor();
        if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth))
          throw new Error(`Unexpected horizontal overflow at ${width}px on ${new URL(path, origin).pathname}.`);
      }
    }
    console.log("Captured 13 figures; the saved trip, session and PDF survived a production restart.");
    console.log("Dashboard, trip and profile fit the nine requested viewport widths.");
  } finally { await browser?.close(); await stop(runtime); }
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
