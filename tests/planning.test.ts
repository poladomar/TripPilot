import { describe, expect, it } from "vitest";
import {
  budgetSummary,
  dates,
  itinerary,
  lastTripDate,
  localCalendarDate,
  minor,
  suggestions,
  tripDateIssue,
} from "../lib/planning";
const trip = {
  destination: "Lisbon",
  interests: "Museums,Food",
  style: "Budget",
  transportation: "Walking",
  budget: 0,
  startDate: "2028-02-28",
  endDate: "2028-03-01",
};
describe("Trip planning", () => {
  it("generates inclusive dates across leap day and rejects invalid spans", () => {
    expect(dates(trip.startDate, trip.endDate)).toEqual([
      "2028-02-28",
      "2028-02-29",
      "2028-03-01",
    ]);
    expect(dates("2028-01-01", "2028-01-31")).toEqual([]);
    expect(dates(trip.endDate, trip.startDate)).toEqual([]);
  });
  it("uses inclusive calendar bounds and distinguishes an inverted or overlong date range", () => {
    expect(localCalendarDate(new Date(2028, 1, 28, 23, 55))).toBe("2028-02-28");
    expect(lastTripDate("2028-02-28")).toBe("2028-03-28");
    expect(dates("2028-02-28", "2028-03-28")).toHaveLength(30);
    expect(dates("2028-02-28", "2028-02-28")).toEqual(["2028-02-28"]);
    expect(tripDateIssue("2028-02-28", "2028-02-27")).toMatch(/on or after/);
    expect(tripDateIssue("2028-02-28", "2028-03-29")).toMatch(/30 days/);
    expect(tripDateIssue("2028-02-30", "2028-03-01")).toMatch(/valid calendar/);
  });
  it("generates three daily suggestions with a budget-conscious evening and no invented prices", () => {
    const plan = itinerary(trip, [
      { title: "City museum", category: "museum", latitude: 38, longitude: -9 },
    ]);
    expect(plan).toHaveLength(3);
    expect(plan[0].activities.map((activity) => activity.period)).toEqual([
      "Morning",
      "Afternoon",
      "Evening",
    ]);
    expect(plan[0].activities[0]).toMatchObject({
      title: "City museum",
      latitude: 38,
    });
    expect(plan[0].activities[2].title).toBe("Take a free evening walk");
    expect(plan[1].activities[0]).not.toHaveProperty("estimate");
  });
  it("suggests items by length and style", () => {
    expect(suggestions(7, "Adventure")).toContainEqual({
      title: "Pack a day bag and refillable bottle",
      category: "Personal items",
    });
    expect(suggestions(7, "Adventure").length).toBeGreaterThan(
      suggestions(2, "Budget").length,
    );
  });
  it("keeps minor units and planned and actual spending separate", () => {
    expect(minor(21.33, "EUR")).toBe(2133);
    expect(minor(2133, "JPY")).toBe(2133);
    expect(
      budgetSummary(2000, 2, [
        { amount: 2500, actual: true, category: "Food" },
        { amount: 1000, actual: false, category: "Food" },
      ]),
    ).toEqual({
      planned: 1000,
      actual: 2500,
      remaining: -500,
      perTraveler: 1250,
      categories: { Food: 2500 },
    });
  });
});
