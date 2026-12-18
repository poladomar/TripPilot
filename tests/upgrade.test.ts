import { describe, expect, it } from "vitest";
import { convertMinor, partitionBudget, toMinor } from "../lib/money";
import {
  calendarDate,
  buildSchedule,
  parseMinute,
  scheduleWarnings,
} from "../lib/schedule";
import { dates } from "../lib/planning";
import { distanceKm, optimizeStops } from "../lib/routing";
import { clientKey, rateLimit } from "../lib/limits";
import { foldCalendar, expenseCsv, tripCalendar } from "../lib/export-data";
import { exportSections, type TripDocument } from "../lib/trip-document";

describe("Coursework planning rules", () => {
  it("keeps ISO calendar days stable across years and timezone boundaries", () => {
    const instant = new Date("2026-12-31T23:15:00Z");
    expect(calendarDate("Europe/Riga", instant)).toBe("2027-01-01");
    expect(calendarDate("America/Los_Angeles", instant)).toBe("2026-12-31");
    expect(dates("2026-12-31", "2027-01-02")).toEqual([
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
    ]);
    expect(parseMinute("24:00")).toBeNull();
    expect(parseMinute("09:35")).toBe(575);
  });
  it("ranks indoor places on a wet day and schedules meals without duplicate attractions or invented admissions", () => {
    const trip = {
      destination: "Riga",
      latitude: 56.95,
      longitude: 24.11,
      interests: "Nature",
      style: "Budget",
      travelers: 2,
      budget: 50000,
      currency: "EUR",
      pace: "Balanced",
      transportation: "Walking",
      startDate: "2027-01-01",
      endDate: "2027-01-02",
    };
    const plan = buildSchedule(
      trip,
      [
        { title: "Park", category: "park", latitude: 56.951, longitude: 24.11 },
        {
          title: "Gallery",
          category: "gallery",
          latitude: 56.95,
          longitude: 24.112,
          sourceUrl: "https://www.openstreetmap.org/node/1",
        },
        {
          title: "Gallery",
          category: "gallery",
          latitude: 56.95,
          longitude: 24.112,
        },
      ],
      [{ date: "2027-01-01", rain: 90, minimum: 3, maximum: 8 }],
    );
    expect(plan.days[0].activities[0]).toMatchObject({
      title: "Gallery",
      sourceName: "OpenStreetMap",
      origin: "generated",
    });
    expect(
      plan.days[0].activities.some(
        (item) => item.title === "Lunch break" && item.fixedTime,
      ),
    ).toBe(true);
    expect(
      plan.days
        .flatMap((day) => day.activities)
        .filter((item) => item.title === "Gallery"),
    ).toHaveLength(1);
    expect(plan.packing).toContain("Pack an umbrella or rain jacket");
    expect(plan.days[0].activities[0]).not.toHaveProperty("estimate");
  });
  it("warns about overlaps without discarding the user’s schedule", () => {
    expect(
      scheduleWarnings(
        [
          {
            title: "Walk",
            period: "Morning",
            startMinute: 540,
            duration: 60,
            latitude: null,
            longitude: null,
          },
          {
            title: "Tour",
            period: "Morning",
            startMinute: 590,
            duration: 30,
            latitude: null,
            longitude: null,
          },
        ],
        "Walking",
      ),
    ).toEqual(["Walk overlaps Tour."]);
  });
  it("optimizes geographic distance while keeping locked and fixed stops at their positions", () => {
    const point = (
      id: string,
      longitude: number,
      locked = false,
      fixedTime = false,
    ) => ({ id, title: id, latitude: 56, longitude, locked, fixedTime });
    const result = optimizeStops(
      [
        point("first", 24, true),
        point("far", 24.08),
        point("near", 24.01),
        point("meal", 24.09, false, true),
      ],
      "Walking",
    );
    expect(result.order.map((item) => item.id)).toEqual([
      "first",
      "near",
      "far",
      "meal",
    ]);
    expect(result.optimized.km).toBeLessThan(result.current.km);
    expect(
      distanceKm(
        { latitude: 0, longitude: 179 },
        { latitude: 0, longitude: -179 },
      ),
    ).toBeCloseTo(222.39, 1);
  });
  it("rounds exactly in minor units and preserves the full allocation", () => {
    expect(toMinor("1.005", "EUR")).toBe(101);
    expect(convertMinor(1000, "EUR", "JPY", "162.35")).toBe(1624);
    expect(convertMinor(152, "JPY", "EUR", "0.0062")).toBe(94);
    expect(
      partitionBudget(1001, [33, 33, 34]).reduce((sum, item) => sum + item, 0),
    ).toBe(1001);
  });
  it("ignores spoofed forwarding by default and gives separate clients independent windows", () => {
    const headers = new Headers({
      "x-forwarded-for": "192.0.2.1, 2001:db8::1",
    });
    expect(clientKey(headers, 0)).toBe("direct");
    expect(clientKey(headers, 1)).toBe("2001:db8::1");
    expect(rateLimit("unit:one", 1, 1000, 100)).toEqual({
      allowed: true,
      retryAfter: 0,
    });
    expect(rateLimit("unit:one", 1, 1000, 105)).toEqual({
      allowed: false,
      retryAfter: 1,
    });
    expect(rateLimit("unit:two", 1, 1000, 105).allowed).toBe(true);
  });
  it("escapes spreadsheet cells and folds Unicode calendar lines without losing characters", () => {
    const trip = {
      destination: "Rīga",
      currency: "EUR",
      timeZone: "Europe/Riga",
      expenses: [{ title: "=1+1", amount: 1500, notes: "private note" }],
      days: [
        {
          date: "2027-01-01",
          activities: [
            {
              id: "sample",
              title: "Bibliotēka",
              startMinute: 540,
              duration: 60,
              notes: "private note",
            },
          ],
        },
      ],
    } as unknown as TripDocument;
    expect(expenseCsv(trip)).toContain(`"'=1+1"`);
    expect(expenseCsv(trip)).not.toContain("private note");
    expect(
      tripCalendar(trip, false, new Date("2026-12-14T00:00:00Z")),
    ).toContain("DTSTART:20270101T070000Z");
    const line = "SUMMARY:" + "Bibliotēka ".repeat(12);
    expect(foldCalendar(line).replaceAll("\r\n ", "")).toBe(line);
    expect(
      foldCalendar(line)
        .split("\r\n")
        .every((part) => Buffer.byteLength(part) <= 75),
    ).toBe(true);
    expect(exportSections("complete", false, false)).toEqual({
      itinerary: true,
      budget: false,
      checklist: true,
      notes: false,
    });
  });
});
