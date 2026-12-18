import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
async function register(page: Page, name: string) {
  const email = randomUUID() + "@example.test";
  await page.goto("/register");
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page
    .getByLabel("Password", { exact: true })
    .fill("valid-demo-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome, " + name }),
  ).toBeVisible();
  return email;
}
async function wizard(page: Page) {
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
}
async function expectAccessibleLayout(page: Page) {
  const violations = (
    await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze()
  ).violations;
  expect(
    violations.map((item) => ({
      id: item.id,
      nodes: item.nodes.map((node) => node.target),
    })),
  ).toEqual([]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
}
test("registration, trip and expense lifecycle, ownership, persistent session and logout", async ({
  page,
  browser,
}) => {
  await page.route("**/api/travel?**", (route) =>
    route.fulfill({
      status: 503,
      json: { error: "Travel data is temporarily unavailable." },
    }),
  );
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
  const email = await register(page, "Coursework traveler");
  await page.getByRole("link", { name: "Create trip", exact: true }).click();
  await page.getByRole("button", { name: "Lisbon", exact: true }).click();
  await page.getByLabel("Departure location").fill("Riga Airport");
  await wizard(page);
  await page.getByLabel("Museums").check();
  await page.getByRole("button", { name: "Create trip" }).click();
  await expect(
    page.getByRole("heading", { name: "Lisbon, Portugal" }),
  ).toBeVisible();
  await expect(
    page.getByText("From Riga Airport", { exact: true }),
  ).toBeVisible();
  const privateUrl = page.url();
  await expect(
    page.getByRole("heading", { name: "Visit a museum", exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Interactive trip map" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Zoom in" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Trip destination" }),
  ).toBeVisible();
  await expect(
    page.getByText("Weather is temporarily unavailable."),
  ).toBeVisible();
  const activity = page.getByRole("article").filter({
    has: page.getByRole("heading", { name: "Visit a museum", exact: true }),
  });
  await activity.getByRole("button", { name: "Mark completed" }).click();
  await expect(
    activity.getByRole("button", { name: "Mark incomplete" }),
  ).toBeVisible();
  const notes = page.getByRole("textbox", { name: "Personal notes", exact: true });
  await notes.fill("Bring a sketchbook");
  await notes.press("Tab");
  await page.getByRole("heading", { name: "Day-by-day itinerary" }).click();
  await expect(
    notes.locator("xpath=ancestor::form").getByRole("status"),
  ).toHaveText("Saved.");
  await page.getByText("Add an expense", { exact: true }).click();
  await page.getByLabel("Expense name").fill("Lunch");
  await page.getByLabel("Amount", { exact: true }).fill("20");
  await page.getByLabel("Expense type").selectOption("Actual");
  await page.getByRole("button", { name: "Add expense", exact: true }).click();
  await expect(page.getByText("Lunch", { exact: true })).toBeVisible();
  await page.getByText("Edit Lunch", { exact: true }).click();
  const edit = page
    .locator("details[open]")
    .filter({ has: page.getByText("Edit Lunch", { exact: true }) });
  await edit.getByLabel("Amount", { exact: true }).fill("25");
  await edit.getByRole("button", { name: "Save expense" }).click();
  await expect(page.getByText("€25.00", { exact: true }).first()).toBeVisible();
  await page
    .getByRole("button", { name: "Complete Pack a charger", exact: true })
    .click();
  await expect(page.getByText(/1 of \d+ items completed/)).toBeVisible();
  await page.reload();
  await expect(page.getByText("Lunch", { exact: true })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Personal notes", exact: true })).toHaveValue(
    "Bring a sketchbook",
  );
  const day = await page.locator("#itinerary time").first().getAttribute("datetime");
  const privateAddress = new URL(privateUrl);
  const tripApi = privateAddress.origin + "/api" + privateAddress.pathname;
  const privateEndpoints = [
    `${privateUrl}/export?format=csv`,
    `${tripApi}/conversion?to=EUR`,
    `${tripApi}/route?date=${day}&mode=Walking`,
  ];
  for (const endpoint of privateEndpoints) {
    const response = await page.request.get(endpoint);
    expect(response.status()).toBe(200);
    expect(response.headers()["cache-control"]).toContain("no-store");
  }
  const other = await browser.newContext({
    baseURL: new URL(privateUrl).origin,
  });
  const stranger = await other.newPage();
  for (const endpoint of privateEndpoints)
    expect((await stranger.request.get(endpoint)).status()).toBe(401);
  await register(stranger, "Separate traveler");
  for (const endpoint of privateEndpoints)
    expect((await stranger.request.get(endpoint)).status()).toBe(404);
  await stranger.goto(privateUrl);
  await expect(
    stranger.getByRole("heading", { name: "Page unavailable" }),
  ).toBeVisible();
  await stranger.goto(privateUrl + "/edit");
  await expect(
    stranger.getByRole("heading", { name: "Page unavailable" }),
  ).toBeVisible();
  await other.close();
  await page.getByRole("link", { name: "Edit trip", exact: true }).click();
  await page.getByLabel("Departure location").fill("Tallinn");
  await wizard(page);
  await page.getByRole("button", { name: "Save trip" }).click();
  await expect(page.getByText(/From Tallinn/)).toBeVisible();
  await page.getByText("Edit Lunch", { exact: true }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Delete expense" }).click();
  await expect(page.getByText("No expenses recorded yet.")).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Delete trip", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await page.getByRole("button", { name: /Account menu for/ }).click();
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL("/");
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: "Email or password is incorrect." }),
  ).toBeVisible();
  await expect(page.getByLabel("Email")).toHaveValue(email);
  await page.getByLabel("Password").fill("valid-demo-password");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome, Coursework traveler" }),
  ).toBeVisible();
  await page.goto(privateUrl);
  await expect(
    page.getByRole("heading", { name: "Page unavailable" }),
  ).toBeVisible();
});
test("public and sign-up pages fit the viewport and pass automated accessibility checks", async ({
  page,
  request,
}) => {
  const response = await request.get("/");
  expect(response.headers()["x-content-type-options"]).toBe("nosniff");
  expect(response.headers()["x-frame-options"]).toBe("DENY");
  expect(response.headers()["content-security-policy"]).toContain("form-action 'self'");
  expect(response.headers()["content-security-policy"]).toContain("object-src 'none'");
  for (const path of ["/", "/register"]) {
    await page.goto(path);
    await expectAccessibleLayout(page);
  }
  expect(
    (
      await request.get("/api/travel?type=weather&latitude=200&longitude=0")
    ).status(),
  ).toBe(400);
  expect(await (await request.get("/sitemap.xml")).text()).toContain(
    "/destinations/lisbon",
  );
});
test("city suggestions use strict prefixes and support keyboard selection and offline search", async ({
  page,
}) => {
  await page.route("**/api/travel?**", (route) => {
    const params = new URL(route.request().url()).searchParams;
    if (params.get("q") === "lis") {
      return route.fulfill({
        json: [
          {
            id: 2267057,
            name: "Lisbon",
            country: "Portugal",
            latitude: 38.725,
            longitude: -9.15,
          },
          {
            id: 920001,
            name: "New Lisbon",
            country: "United States",
            latitude: 40,
            longitude: -95,
          },
        ],
      });
    }
    return route.fulfill({
      status: 503,
      json: { error: "Provider unavailable" },
    });
  });
  await page.goto("/");
  const hero = page.getByRole("combobox", { name: "Search destinations" });
  const suggestions = page.getByRole("listbox", { name: "City suggestions" });
  await hero.fill("l");
  await expect(suggestions.getByRole("option").nth(1)).toBeVisible();
  for (const name of await suggestions.locator("strong").allTextContents()) {
    expect(name.toLowerCase()).toMatch(/^l/);
  }
  const liveResponse = page.waitForResponse((response) =>
    response.url().includes("type=search&q=lis"),
  );
  await hero.fill("lis");
  await liveResponse;
  await expect(
    suggestions.getByRole("option", { name: /^Lisbon/ }),
  ).toHaveCount(1);
  await expect(
    suggestions.getByRole("option", { name: /New Lisbon/ }),
  ).toHaveCount(0);
  await hero.press("ArrowDown");
  await expect(
    suggestions.getByRole("option", { name: /^Lisbon/, selected: true }),
  ).toBeVisible();
  await hero.press("Escape");
  await expect(suggestions).toBeHidden();
  await hero.press("ArrowDown");
  await hero.press("Enter");
  await expect(page).toHaveURL("/destinations/lisbon");

  await page.goto("/destinations");
  const explorer = page.getByRole("combobox", { name: "City or country" });
  await explorer.fill("Ríg");
  await expect(suggestions.getByRole("option", { name: /Riga/ })).toBeVisible();
  await expect(
    page.getByText("Live search is unavailable. Showing saved suggestions."),
  ).toBeVisible();
  await suggestions.getByRole("option", { name: /Riga/ }).click();
  await expect(explorer).toHaveValue("Riga, Latvia");
  await explorer.fill("Latvia");
  await page.getByRole("button", { name: "Search destinations" }).click();
  await expect(
    page.getByRole("heading", { name: "Cities by country" }),
  ).toBeVisible();
  await page.getByRole("link", { name: /^Riga, Latvia/ }).click();
  await expect(page).toHaveURL("/destinations/riga");
  await expect(page.getByRole("heading", { level: 1, name: /^Riga/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "Plan a trip", exact: true })).toHaveAttribute("href", /destination=Riga/);
});

test("the wizard keeps city selection and dates in sync and previews the saved plan", async ({
  page,
}) => {
  await page.route("**/api/travel?**", (route) =>
    route.fulfill({ status: 503, json: { error: "Provider unavailable" } }),
  );
  await register(page, "Date tester");
  await page.getByRole("link", { name: "Create trip", exact: true }).click();
  const city = page.getByRole("combobox", { name: "Find a city" });
  const departure = page.getByRole("combobox", { name: "Departure location" });
  const continueButton = page.getByRole("button", { name: "Continue" });
  const suggestions = page.getByRole("listbox", { name: "City suggestions" });
  const riga = page.getByRole("option", { name: /^Riga/ });
  await expect(
    page.getByRole("button", { name: "Lisbon", exact: true }),
  ).toBeVisible();
  await expectAccessibleLayout(page);
  await city.fill("rig");
  await riga.click();
  await expect(city).toHaveValue("Riga, Latvia");
  await expect(suggestions).toBeHidden();
  await expect(
    page.getByRole("button", { name: "Lisbon", exact: true }),
  ).toBeHidden();
  await departure.focus();
  await city.focus();
  await city.press("ArrowDown");
  await expect(city).toHaveAttribute("aria-expanded", "false");
  await city.fill("bar");
  await departure.fill("tallin");
  const departureCities = page.getByRole("listbox", {
    name: "Departure cities",
  });
  const tallinn = departureCities.getByRole("option", { name: /^Tallinn/ });
  await expect(tallinn).toBeVisible();
  await departure.press("ArrowDown");
  await expect(tallinn).toHaveAttribute("aria-selected", "true");
  await departure.press("Enter");
  await expect(departure).toHaveValue("Tallinn, Estonia");
  await expect(departureCities).toBeHidden();
  await continueButton.click();
  await expect(
    page.getByRole("alert").filter({
      hasText: "Choose a city from the suggestions or enter coordinates.",
    }),
  ).toBeVisible();
  await city.fill("rig");
  await riga.click();
  await continueButton.click();

  const start = page.getByLabel("Start date", { exact: true }).filter({ visible: true });
  const end = page.getByLabel("End date", { exact: true }).filter({ visible: true });
  await start.fill("2028-02-28");
  await expect(end).toHaveValue("2028-02-28");
  await expect(end).toHaveAttribute("min", "2028-02-28");
  await expect(end).toHaveAttribute("max", "2028-03-28");
  await end.fill("2028-02-27");
  await continueButton.click();
  await expect(end).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText(/end date must be on or after/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Create trip" })).toBeHidden();
  await end.fill("2028-03-29");
  await continueButton.click();
  await expect(page.getByText("Trips can be up to 30 days.")).toBeVisible();
  await end.fill("2028-03-01");
  await start.fill("2028-01-25");
  await expect(end).toHaveValue("2028-01-25");
  await start.fill("2028-02-28");

  const chooseDates = page.getByRole("button", {
    name: "Choose dates",
    exact: true,
  });
  const calendar = page.getByRole("dialog", { name: "Choose trip dates" });
  await chooseDates.click();
  const feb28 = calendar.getByRole("button", {
    name: "Monday, February 28, 2028",
  });
  await expect(feb28).toBeFocused();
  await feb28.press("Enter");
  await expect(
    calendar.getByRole("button", { name: "Sunday, February 27, 2028" }),
  ).toBeDisabled();
  await feb28.press("ArrowRight");
  await expect(
    calendar.getByRole("button", { name: "Tuesday, February 29, 2028" }),
  ).toBeFocused();
  await calendar.getByRole("button", { name: "Next month" }).click();
  await calendar
    .getByRole("button", { name: "Wednesday, March 1, 2028" })
    .click();
  await expectAccessibleLayout(page);
  await calendar.getByRole("button", { name: "Apply dates" }).click();
  await expect(calendar).toBeHidden();
  await expect(end).toHaveValue("2028-03-01");
  await chooseDates.click();
  await feb28.press("Enter");
  await feb28.press("Escape");
  await expect(calendar).toBeHidden();
  await expect(end).toHaveValue("2028-03-01");
  await expect(
    page.getByText("3 days including arrival and departure."),
  ).toBeVisible();
  await page.getByLabel("Travelers").fill("2");
  await page.getByLabel("Total budget").fill("600");
  await continueButton.click();
  const preview = page.getByRole("region", { name: "Itinerary preview" });
  await expect(preview.getByText("€100.00")).toBeVisible();
  await expect(preview.getByText("Take a free evening walk")).toBeVisible();
  await page.getByLabel("Travel style").selectOption("Family");
  await page.getByLabel("Museums").check();
  await expect(preview.getByText("Visit a museum")).toBeVisible();
  const previewPhoto = preview.locator('img[src*="museum.webp"]');
  await previewPhoto.scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      previewPhoto.evaluate((image: HTMLImageElement) => image.naturalWidth),
    )
    .toBeGreaterThan(0);
  await expect(
    preview.getByText("Have an early dinner near your stay"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(end).toHaveValue("2028-03-01");
  await continueButton.click();
  await page.getByRole("button", { name: "Create trip" }).click();
  await expect(
    page.getByRole("heading", { name: "Riga, Latvia" }),
  ).toBeVisible();
  await expect(
    page.getByText("From Tallinn, Estonia", { exact: true }),
  ).toBeVisible();
  const savedPhoto = page.locator('#itinerary img[src*="museum.webp"]').first();
  await savedPhoto.scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      savedPhoto.evaluate((image: HTMLImageElement) => image.naturalWidth),
    )
    .toBeGreaterThan(0);
  await expect(
    page.locator("summary").filter({ hasText: "Day 3" }).locator("time"),
  ).toHaveAttribute("datetime", "2028-03-01");
  await expect(
    page
      .getByRole("heading", { name: "Have an early dinner near your stay" })
      .first(),
  ).toBeVisible();
  await expectAccessibleLayout(page);

  const notes = page.getByRole("textbox", { name: "Personal notes", exact: true }).first();
  await notes.fill("Keep the sketchbook on day one.");
  await page.getByRole("button", { name: "Save day notes" }).first().click();
  await expect(
    notes.locator("xpath=ancestor::form").getByRole("status"),
  ).toHaveText("Saved.");
  await page.getByRole("link", { name: "Edit trip" }).click();
  await expect(page.getByRole("heading", { name: "Edit trip", exact: true })).toBeVisible();
  await continueButton.click();
  await end.fill("2028-03-02");
  await continueButton.click();
  await page.getByRole("button", { name: "Save trip" }).click();
  await expect(
    page.locator("summary").filter({ hasText: "Day 4" }).locator("time"),
  ).toHaveAttribute("datetime", "2028-03-02");
  await expect(notes).toHaveValue("Keep the sketchbook on day one.");
});

test("profile changes, password rotation and account deletion", async ({
  page,
}) => {
  await register(page, "Profile traveler");
  await page.getByRole("button", { name: /Account menu for/ }).click();
  await page.getByRole("link", { name: "Profile settings" }).click();
  await page.getByRole("textbox", { name: "Name", exact: true }).fill("Updated traveler");
  await page.getByLabel("Preferred currency").selectOption("USD");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Profile saved.");
  const passwordForm = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Change password", exact: true }),
  });
  await passwordForm.getByLabel("Current password").fill("valid-demo-password");
  await passwordForm.getByLabel("New password").fill("changed-demo-password");
  await passwordForm.getByRole("button", { name: "Change password" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Password changed." }),
  ).toBeVisible();
  const deletion = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Delete account", exact: true }),
  });
  await deletion.getByLabel("Current password").fill("changed-demo-password");
  await deletion.getByLabel("Type DELETE to confirm").fill("DELETE");
  page.once("dialog", (dialog) => dialog.accept());
  await deletion.getByRole("button", { name: "Delete account" }).click();
  await expect(page).toHaveURL("/");
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
});
