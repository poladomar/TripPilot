export const styles = [
  "Budget",
  "Luxury",
  "Adventure",
  "Romantic",
  "Family",
  "Cultural",
  "Relaxation",
  "Business",
] as const;
export const interests = [
  "Museums",
  "Nature",
  "Shopping",
  "Food",
  "Nightlife",
  "Historical landmarks",
  "Beaches",
  "Hiking",
  "Photography",
  "Entertainment",
] as const;
export const currencies = [
  "EUR",
  "USD",
  "GBP",
  "JPY",
  "CAD",
  "AUD",
  "CHF",
  "SEK",
  "PLN",
] as const;
export const expenseCategories = [
  "Flights",
  "Accommodation",
  "Food",
  "Transportation",
  "Attractions",
  "Shopping",
  "Entertainment",
  "Other",
] as const;
export const checklistCategories = [
  "Documents",
  "Clothing",
  "Electronics",
  "Toiletries",
  "Medication",
  "Travel essentials",
  "Personal items",
] as const;
export const periods = ["Morning", "Afternoon", "Evening"] as const;
export const minor = (value: number, currency: string) =>
  Math.round(value * (currency === "JPY" ? 1 : 100));
export const major = (value: number, currency: string) =>
  value / (currency === "JPY" ? 1 : 100);
export const money = (value: number, currency: string) =>
  new Intl.NumberFormat("en", { style: "currency", currency }).format(
    major(value, currency),
  );
export const MAX_TRIP_DAYS = 30;
const dayMs = 86_400_000;
const dayLabel = new Intl.DateTimeFormat("en", {
  weekday: "short",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
const rangeLabel = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

function calendarTime(value: string) {
  const time = Date.parse(value + "T00:00:00Z");
  return Number.isFinite(time) &&
    new Date(time).toISOString().slice(0, 10) === value
    ? time
    : NaN;
}

export function localCalendarDate(now = new Date()) {
  return [
    String(now.getFullYear()).padStart(4, "0"),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
}

export function tripDayLabel(date: string) {
  return dayLabel.format(calendarTime(date));
}

export function tripRangeLabel(start: string, end: string) {
  return rangeLabel.formatRange(calendarTime(start), calendarTime(end));
}

export function lastTripDate(start: string) {
  const first = calendarTime(start);
  if (!Number.isFinite(first)) return undefined;
  const limit = Math.min(
    first + (MAX_TRIP_DAYS - 1) * dayMs,
    calendarTime("9999-12-31"),
  );
  return new Date(limit).toISOString().slice(0, 10);
}

export function tripDateIssue(start: string, end: string) {
  if (!start || !end) return "Choose both trip dates.";
  const limit = lastTripDate(start);
  if (!limit || !Number.isFinite(calendarTime(end)))
    return "Enter valid calendar dates.";
  if (end < start) return "The end date must be on or after the start date.";
  if (end > limit) return `Trips can be up to ${MAX_TRIP_DAYS} days.`;
  return null;
}

export function dates(start: string, end: string) {
  if (tripDateIssue(start, end)) return [];
  const first = calendarTime(start);
  const last = calendarTime(end);
  return Array.from({ length: (last - first) / dayMs + 1 }, (_, i) =>
    new Date(first + i * dayMs).toISOString().slice(0, 10),
  );
}
export type Place = {
  title: string;
  category: string;
  latitude: number;
  longitude: number;
  sourceUrl?: string;
};
export function itinerary(
  trip: {
    destination: string;
    interests: string;
    style: string;
    transportation: string;
    startDate: string;
    endDate: string;
    budget: number;
  },
  attractions: Place[] = [],
) {
  const options: Record<string, string> = {
    Museums: "Visit a museum",
    Nature: "Explore a public park",
    Shopping: "Browse independent shops",
    Food: "Explore a local food market",
    Nightlife: "Explore an evening neighborhood",
    "Historical landmarks": "Explore the historic center",
    Beaches: "Spend time on the waterfront",
    Hiking: "Find a marked nature trail",
    Photography: "Take a neighborhood photo walk",
    Entertainment: "Look for a local performance",
  };
  const preferences = trip.interests.split(",").filter(Boolean);
  const ideas = preferences.length
    ? preferences.map((item) => options[item]).filter(Boolean)
    : [
        "Walk through the city center",
        "Explore a local market",
        "Find a neighborhood café",
      ];
  const ranked = [...attractions].sort(
    (a, b) =>
      Number(
        preferences.some((i) =>
          b.category.toLowerCase().includes(i.toLowerCase().replace(/s$/, "")),
        ),
      ) -
      Number(
        preferences.some((i) =>
          a.category.toLowerCase().includes(i.toLowerCase().replace(/s$/, "")),
        ),
      ),
  );
  return dates(trip.startDate, trip.endDate).map((date, day) => ({
    date,
    activities: periods.map((period, position) => {
      const index = day * 2 + position;
      const place = position < 2 ? ranked[index] : undefined;
      const lowCost = trip.style === "Budget" || trip.budget === 0;
      const title =
        place?.title ??
        (position === 2
          ? lowCost
            ? "Take a free evening walk"
            : trip.style === "Family"
              ? "Have an early dinner near your stay"
              : "Explore local dinner options"
          : [
              ...ideas,
              "Explore a different neighborhood",
              "Visit a public square",
              "Find a local park",
            ][index % (ideas.length + 3)]);
      return {
        title,
        period,
        position,
        duration: trip.style === "Relaxation" ? 60 : position === 1 ? 120 : 75,
        transportation: trip.transportation,
        notes: place
          ? "OpenStreetMap listing. Check hours, access and costs before visiting."
          : "Planning suggestion for " +
            trip.destination +
            ". Confirm local options before setting out.",
        latitude: place?.latitude,
        longitude: place?.longitude,
      };
    }),
  }));
}
export function suggestions(dayCount: number, style: string) {
  const base = [
    { title: "Pack ID and travel confirmations", category: "Documents" },
    { title: "Pack a charger", category: "Electronics" },
    { title: "Pack daily toiletries", category: "Toiletries" },
    { title: "Pack personal medication", category: "Medication" },
    { title: "Pack comfortable shoes", category: "Clothing" },
    { title: "Save emergency contact details", category: "Travel essentials" },
  ];
  if (dayCount > 4)
    base.push({
      title: "Plan laundry or pack extra layers",
      category: "Clothing",
    });
  if (style === "Adventure")
    base.push({
      title: "Pack a day bag and refillable bottle",
      category: "Personal items",
    });
  if (style === "Business")
    base.push({
      title: "Pack presentation equipment",
      category: "Electronics",
    });
  if (style === "Family")
    base.push({
      title: "Pack snacks and travel activities",
      category: "Personal items",
    });
  return base;
}
export function budgetSummary(
  budget: number,
  travelers: number,
  expenses: { amount: number; actual: boolean; category: string }[],
) {
  let planned = 0,
    actual = 0;
  const categories: Record<string, number> = {};
  for (const item of expenses) {
    if (item.actual) {
      actual += item.amount;
      categories[item.category] =
        (categories[item.category] ?? 0) + item.amount;
    } else planned += item.amount;
  }
  return {
    planned,
    actual,
    remaining: budget - actual,
    perTraveler: Math.round(actual / travelers),
    categories,
  };
}
