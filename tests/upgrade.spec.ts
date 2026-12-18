import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";

function isolatedDatabase() {
  const filename = process.env.TRIPPILOT_E2E_TEST_DATABASE;
  if (!filename || !/^e2e-\d+\.db$/.test(filename))
    throw new Error("An isolated test database is required.");
  return new DatabaseSync("prisma/" + filename);
}

async function register(page: Page) {
  const email = `${randomUUID()}@example.test`;
  await page.goto("/register");
  await page.getByLabel("Name", { exact: true }).fill("Upgrade traveler");
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page
    .getByLabel("Password", { exact: true })
    .fill("upgrade-test-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome, Upgrade traveler" }),
  ).toBeVisible();
  return email;
}

async function prepareTrip(page: Page, destination: string) {
  await page.getByRole("link", { name: "Create trip", exact: true }).click();
  const search = page.getByRole("combobox", { name: "Find a city" });
  await search.fill(destination);
  await page
    .getByRole("option", { name: new RegExp("^" + destination, "i") })
    .first()
    .click();
  await page.getByLabel("Departure location").fill("Riga Airport");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Start date").fill("2028-02-28");
  await page.getByLabel("End date").fill("2028-03-01");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("Museums", { exact: true }).check();
  await page.getByRole("button", { name: "Create trip", exact: true }).click();
  await expect(page).toHaveURL(/\/trips\/[^/]+$/);
  await expect(
    page.getByRole("heading", { name: "Day-by-day itinerary" }),
  ).toBeVisible();
}

async function accessibility(page: Page, selector?: string) {
  let audit = new AxeBuilder({ page }).withTags([
    "wcag2a",
    "wcag2aa",
    "wcag21a",
    "wcag21aa",
    "wcag22aa",
  ]);
  if (selector) audit = audit.include(selector);
  const violations = (await audit.analyze()).violations.map(
    ({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) }),
  );
  expect(violations).toEqual([]);
}

test("plan provenance, locked regeneration, editing review, exports and revocable sharing", async ({
  page,
  browser,
}) => {
  await page.route("https://tile.openstreetmap.org/**", (route) =>
    route.abort(),
  );
  await register(page);
  const account = page.getByRole("button", {
    name: /Account menu for Upgrade traveler/,
  });
  await expect(account).toBeVisible();
  await account.click();
  await expect(
    page.getByRole("link", { name: "Profile settings" }),
  ).toBeVisible();
  await account.press("Escape");
  await expect(
    page.getByRole("link", { name: "Profile settings" }),
  ).toBeHidden();
  await accessibility(page);
  await prepareTrip(page, "Barcelon");
  await expect(
    page.getByRole("heading", { name: "Barcelona, Spain" }),
  ).toBeVisible();
  const trip = page.url();
  const fixture = page
    .getByRole("article")
    .filter({
      has: page.getByRole("heading", { name: "Fixture museum", exact: true }),
    });
  await expect(fixture).toBeVisible();
  await fixture
    .getByRole("button", { name: "Lock activity", exact: true })
    .click();
  await expect(
    fixture.getByRole("button", { name: "Unlock activity" }),
  ).toBeVisible();
  if (test.info().project.name === "desktop") {
    const garden = page.getByRole("button", { name: "Drag Fixture garden" });
    const lunch = page.getByRole("article").filter({
      has: page.getByRole("heading", { name: "Lunch break", exact: true }),
    });
    await garden.scrollIntoViewIfNeeded();
    const grip = await garden.boundingBox();
    const target = await lunch.boundingBox();
    expect(grip).not.toBeNull();
    expect(target).not.toBeNull();
    await page.mouse.move(grip!.x + grip!.width / 2, grip!.y + grip!.height / 2);
    await page.mouse.down();
    await page.mouse.move(target!.x + target!.width / 2, target!.y + target!.height / 2, { steps: 12 });
    await page.mouse.up();
    await expect(page.getByText("Activity order saved.", { exact: true })).toBeVisible();
    const day = page.locator(".itinerary-day").first();
    await expect(day.getByRole("heading", { level: 3 }).nth(1)).toHaveText("Fixture garden");
  }
  await fixture.getByRole("button", { name: "Show on map" }).click();
  const map = page.locator("#trip-map");
  await expect(map.getByText(/Approximate straight-line distance/)).toBeVisible();
  await map.getByRole("button", { name: "Optimize route", exact: true }).click();
  await expect(map.getByRole("heading", { name: "Proposed route order" })).toBeVisible();
  await expect(map.getByText("Fixture museum · Fixed", { exact: true })).toBeVisible();
  const addToggle = page.locator("summary").filter({ hasText: /^Add an activity$/ }).first();
  await addToggle.click();
  const addActivity = addToggle.locator("..");
  await addActivity
    .getByLabel("Activity name", { exact: true })
    .fill("Rīgas bibliotēka");
  await addActivity.getByLabel("Start time", { exact: true }).fill("18:00");
  await addActivity.getByRole("button", { name: "Add activity", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Rīgas bibliotēka", exact: true }),
  ).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page
    .getByRole("button", { name: "Regenerate this day", exact: true })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { name: "Rīgas bibliotēka", exact: true }),
  ).toBeVisible();
  await expect(
    fixture.getByRole("button", { name: "Unlock activity" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Undo last itinerary change" })
    .click();
  await expect(
    page.getByRole("button", { name: "Undo last itinerary change" }),
  ).toBeHidden();
  await page.getByText("Add an expense", { exact: true }).click();
  await page.getByLabel("Expense name").fill("Private lunch");
  await page.getByLabel("Amount", { exact: true }).fill("20");
  await page
    .getByRole("combobox", { name: "Expense currency", exact: true })
    .selectOption("USD");
  await page.getByLabel("Expense date").fill("2028-02-28");
  await page.getByRole("combobox", { name: "Expense type" }).selectOption({ label: "Actual" });
  await page.getByRole("button", { name: "Add expense", exact: true }).click();
  await expect(page.getByText(/Original \$20\.00/)).toBeVisible();
  await page.getByRole("link", { name: "Edit trip", exact: true }).click();
  await page.getByRole("combobox", { name: "Find a city" }).fill("tallin");
  await page.getByRole("option", { name: /^Tallinn/ }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel("End date", { exact: true }).filter({ visible: true }).fill("2028-02-29");
  await page.getByRole("combobox", { name: "Currency", exact: true }).selectOption("USD");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Review removed dates" }),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Activities from the previous destination" })
    .selectOption("keep");
  await page.getByRole("combobox", { name: "Activities on removed dates" }).selectOption("move");
  await page.getByRole("combobox", { name: "Move activities to" }).selectOption("2028-02-29");
  await page.getByLabel("Apply these converted amounts").check();
  await page.getByRole("button", { name: "Save trip", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Tallinn, Estonia" }),
  ).toBeVisible();
  await expect(page.getByText(/Planned for Barcelona/).first()).toBeVisible();
  for (const [format, signature] of [
    ["pdf", "%PDF"],
    ["csv", "Private lunch"],
    ["ics", "BEGIN:VCALENDAR"],
  ]) {
    const response = await page.request.get(
      trip + "/export?format=" + format + "&section=complete",
    );
    expect(response.ok()).toBe(true);
    expect((await response.body()).toString("utf8")).toContain(signature);
  }
  const sharing = page.locator("#sharing");
  await sharing.getByRole("button", { name: "Create sharing link" }).click();
  const share = sharing.getByRole("link", { name: "Open shared view" });
  await expect(share).toBeVisible();
  const url = new URL((await share.getAttribute("href"))!, trip).href;
  const stranger = await browser.newContext();
  try {
    const publicPage = await stranger.newPage();
    await publicPage.goto(url);
    await expect(
      publicPage.getByRole("heading", { name: "Tallinn, Estonia" }),
    ).toBeVisible();
    await expect(
      publicPage.getByText("Private lunch", { exact: true }),
    ).toHaveCount(0);
    await expect(publicPage.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/,
    );
    await accessibility(publicPage);
    expect(
      (await publicPage.request.get(trip + "/export?format=pdf")).status(),
    ).toBe(401);
    await sharing.getByRole("button", { name: "Revoke link" }).click();
    await expect(sharing.getByRole("status")).toContainText("revoked");
    await publicPage.reload();
    await expect(
      publicPage.getByRole("heading", { name: "Page unavailable" }),
    ).toBeVisible();
    await sharing.getByRole("button", { name: "Create sharing link" }).click();
    const newUrl = new URL((await share.getAttribute("href"))!, trip).href;
    expect(newUrl).not.toBe(url);
    const db = isolatedDatabase();
    try {
      db.prepare("UPDATE TripShare SET expiresAt = ? WHERE tripId = ?")
        .run("2000-01-01T00:00:00.000Z", new URL(trip).pathname.split("/").at(-1)!);
    } finally {
      db.close();
    }
    await publicPage.goto(newUrl);
    await expect(publicPage.getByRole("heading", { name: "Page unavailable" })).toBeVisible();
  } finally {
    await stranger.close();
  }
  await accessibility(page, "#itinerary");
  await accessibility(page, "#trip-map");
  await accessibility(page, "#budget");
});

test("expired sessions redirect and the public layout fits the requested widths", async ({
  page,
}, info) => {
  const email = await register(page);
  await page.goto("/dashboard/profile");
  await accessibility(page);
  const db = isolatedDatabase();
  try {
    db.prepare(
      "UPDATE Session SET expiresAt = ? WHERE userId IN (SELECT id FROM User WHERE email = ?)",
    ).run("2000-01-01T00:00:00.000Z", email);
  } finally {
    db.close();
  }
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
  if (info.project.name !== "desktop") return;
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  const theme = page.getByRole("button", { name: "Toggle color theme" });
  await theme.click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await accessibility(page);
  await theme.click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  for (const name of ["Cultural", "Adventure", "Relaxation"]) {
    const href = await page.getByRole("link", { name, exact: true }).getAttribute("href");
    expect(href).toBe(`/destinations?style=${name}`);
    expect((await page.request.get(href!)).ok()).toBe(true);
  }
  for (const width of [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ["/", "/destinations", "/register"]) {
      await page.goto(path);
      await expect(page.locator("h1")).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
  }
});
