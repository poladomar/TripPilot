import { PrismaClient } from "@prisma/client";
import { randomBytes, scryptSync } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";

const request = vi.hoisted(() => ({
  client: undefined as PrismaClient | undefined,
  token: undefined as string | undefined,
  options: undefined as Record<string, unknown> | undefined,
}));
vi.mock("../lib/db", () => ({ get db() { return request.client; } }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({
    get: () => request.token ? { value: request.token } : undefined,
    set: (_name: string, value: string, options: Record<string, unknown>) => {
      request.token = value;
      request.options = options;
    },
    delete: () => { request.token = undefined; },
  }),
}));

import { login, mutateTrip } from "../lib/actions";
import { currentSession, digest, hashPassword, startSession, verifyPassword } from "../lib/auth";
import { manageShare } from "../lib/sharing";

let db: PrismaClient;
let directory: string;
let database: string;
let owner: { id: string; password: string };
let otherId: string;

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [field, value] of Object.entries(fields)) data.set(field, value);
  return data;
}

beforeAll(async () => {
  directory = mkdtempSync(join(tmpdir(), "trippilot-access-test-"));
  database = join(directory, "test.db");
  const sqlite = new DatabaseSync(database);
  try {
    for (const migration of ["20261207000000_init", "20261214000000_coursework_upgrade"]) {
      sqlite.exec(readFileSync(`prisma/migrations/${migration}/migration.sql`, "utf8"));
    }
  } finally {
    sqlite.close();
  }
  db = new PrismaClient({ datasourceUrl: "file:" + database.replaceAll("\\", "/") });
  request.client = db;
  const password = await hashPassword("test-account-password");
  owner = await db.user.create({ data: { name: "Owner", email: "owner@example.test", password } });
  const other = await db.user.create({ data: { name: "Traveler", email: "traveler@example.test", password } });
  otherId = other.id;
});

afterEach(() => {
  request.token = undefined;
  request.options = undefined;
  vi.unstubAllEnvs();
});

afterAll(async () => {
  await db?.$disconnect();
  if (!directory) return;
  for (const suffix of ["", "-wal", "-shm", "-journal"]) rmSync(database + suffix, { force: true });
  rmdirSync(directory);
});

it("rotates the session in the same browser and keeps another device signed in", async () => {
  vi.stubEnv("SITE_URL", "https://trippilot.example.test");
  await expect(startSession(owner.id, owner.password)).resolves.toBe(true);
  const previous = request.token!;
  request.token = undefined;
  await expect(startSession(owner.id, owner.password)).resolves.toBe(true);
  const anotherDevice = request.token!;
  request.token = previous;
  await expect(startSession(owner.id, owner.password)).resolves.toBe(true);
  expect(request.options).toMatchObject({ httpOnly: true, secure: true, sameSite: "lax", path: "/" });
  expect(request.token === previous).toBe(false);
  expect(await db.session.count({ where: { token: digest(previous) } })).toBe(0);
  expect(await db.session.count({ where: { token: digest(anotherDevice) } })).toBe(1);
  request.token = previous;
  await expect(currentSession()).resolves.toBeNull();
});

it("refuses to open a session when the verified password hash is no longer current", async () => {
  await expect(startSession(owner.id, "outdated password hash")).resolves.toBe(false);
  expect(request.token).toBeUndefined();
});

it("upgrades an existing password hash only after checking the original password", async () => {
  const password = "test-legacy-account-password";
  const salt = randomBytes(16).toString("hex");
  const stored = salt + ":" + scryptSync(password, salt, 64).toString("hex");
  const email = "legacy@example.test";
  const legacy = await db.user.create({ data: { name: "Existing account", email, password: stored } });
  const initial = { message: "" };

  await expect(login(initial, form({ email, password: "wrong-password" }))).resolves.toEqual({ message: "Email or password is incorrect." });
  expect(await db.user.findUniqueOrThrow({ where: { id: legacy.id } })).toMatchObject({ password: stored });
  await expect(login(initial, form({ email, password }))).rejects.toThrow("NEXT_REDIRECT");
  const updated = await db.user.findUniqueOrThrow({ where: { id: legacy.id } });
  expect(updated.password).toMatch(/^scrypt-v2:/);
  await expect(verifyPassword(password, updated.password)).resolves.toBe(true);
  await expect(verifyPassword("wrong-password", updated.password)).resolves.toBe(false);
  await expect(currentSession()).resolves.toMatchObject({ userId: legacy.id });
});

it("rejects changes to trips and related records outside the signed-in owner's trip", async () => {
  await startSession(owner.id, owner.password);
  const tripFields = {
    destination: "Lisbon", departure: "Riga", latitude: 38.72, longitude: -9.14,
    startDate: "2028-03-01", endDate: "2028-03-02", travelers: 1, budget: 50000,
    currency: "EUR", style: "Budget", accommodation: "Hotel", transportation: "Walking", interests: "",
  };
  const ownTrip = await db.trip.create({ data: { ...tripFields, userId: owner.id } });
  const otherTrip = await db.trip.create({ data: { ...tripFields, userId: otherId } });
  const expense = await db.expense.create({ data: { tripId: otherTrip.id, title: "Lunch", category: "Food", amount: 1500, actual: true } });
  const checklist = await db.checklistItem.create({ data: { tripId: otherTrip.id, title: "Passport", category: "Documents" } });
  const day = await db.itineraryDay.create({ data: { tripId: otherTrip.id, date: tripFields.startDate } });
  const activity = await db.activity.create({ data: {
    dayId: day.id, title: "Museum", duration: 60, period: "Morning", position: 0,
    transportation: "Walking", notes: "",
  } });

  const initial = { message: "" };
  await expect(mutateTrip(otherTrip.id, initial, form({ operation: "deleteTrip" }))).resolves.toEqual({ message: "Trip unavailable." });
  await expect(manageShare(otherTrip.id, initial, form({ operation: "revoke" }))).resolves.toEqual({ message: "Trip unavailable." });
  for (const [operation, id] of [["deleteExpense", expense.id], ["deleteItem", checklist.id], ["deleteActivity", activity.id]]) {
    await expect(mutateTrip(ownTrip.id, initial, form({ operation, id }))).resolves.not.toHaveProperty("ok", true);
  }
  await expect(mutateTrip(ownTrip.id, initial, form({
    operation: "expense", id: expense.id, title: "Lunch", category: "Food", amount: "21", kind: "Actual",
  }))).resolves.toEqual({ message: "Expense unavailable." });
  expect(await db.trip.findUnique({ where: { id: ownTrip.id }, select: { revision: true } })).toEqual({ revision: 0 });
  expect(await db.expense.findUnique({ where: { id: expense.id } })).toMatchObject({ amount: 1500 });
  expect(await db.checklistItem.count({ where: { id: checklist.id } })).toBe(1);
  expect(await db.activity.count({ where: { id: activity.id } })).toBe(1);
});
