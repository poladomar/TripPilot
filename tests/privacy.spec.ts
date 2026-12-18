import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

test("punctuation and markup remain literal after a database round trip", async ({ page }) => {
  const name = "O'Neil & D’Arcy <em>Riga</em> — 10%;";
  await page.goto("/register");
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByLabel("Email", { exact: true }).fill(randomUUID() + "@example.test");
  await page.getByLabel("Password", { exact: true }).fill("local-example-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.reload();
  const heading = page.getByRole("heading", { name: "Welcome, " + name });
  await expect(heading).toBeVisible();
  await expect(heading.locator("em")).toHaveCount(0);
  const session = (await page.context().cookies()).find(c => c.name === "trippilot_session");
  expect(session).toMatchObject({ httpOnly: true, sameSite: "Lax", path: "/" });
  await page.context().clearCookies();
  await page.goto("/dashboard/profile");
  await expect(page).toHaveURL(/\/login$/);
});

test("travel API rejects invalid inputs before calling a provider", async ({ request }) => {
  for (const params of [
    "type=weather&latitude=91&longitude=25",
    "type=attractions&latitude=50&longitude=181",
    "type=exchange&from=EUR&to=unknown",
    "type=search&q=x",
    "type=unknown",
  ]) {
    const response = await request.get("/api/travel?" + params);
    expect(response.status()).toBe(400);
    expect(await response.json()).toEqual({ error: "Check the request parameters." });
  }
});
