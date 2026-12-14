import { dates, itinerary, type Place } from "./planning";
import {
  distanceKm,
  hasPoint,
  routeEstimate,
  routeMode,
  type Point,
} from "./routing";
import { currencyScale } from "./money";

export const paces = ["Relaxed", "Balanced", "Intensive"] as const;
export const periodMinute: Record<string, number> = {
  Morning: 540,
  Afternoon: 840,
  Evening: 1110,
};
type PlanTrip = Parameters<typeof itinerary>[0] &
  Point & { travelers: number; currency: string; pace: string };
export type ForecastDay = {
  date: string;
  rain: number | null;
  minimum: number | null;
  maximum: number | null;
};
export type PlannedActivity = {
  title: string;
  period: string;
  duration: number;
  position: number;
  transportation: string;
  notes: string;
  description: string;
  latitude: number | null;
  longitude: number | null;
  origin: "generated";
  startMinute: number;
  fixedTime: boolean;
  category: string;
  sourceName: string | null;
  sourceUrl: string | null;
  plannedFor: string;
};

export const formatMinute = (minute: number) =>
  `${String(Math.floor(minute / 60) % 24).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
export function parseMinute(value: string) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return null;
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}
export function timeOfDay(minute: number) {
  if (minute < 720) return "Morning";
  if (minute < 1020) return "Afternoon";
  return "Evening";
}
const matches: Record<string, string[]> = {
  Museums: ["museum", "gallery"],
  Nature: ["park", "garden", "zoo", "aquarium"],
  "Historical landmarks": ["castle", "monument", "archaeological_site"],
  Hiking: ["viewpoint", "park"],
  Photography: ["viewpoint", "monument", "castle"],
  Entertainment: ["attraction", "zoo", "aquarium"],
};
const indoors = new Set(["museum", "gallery", "aquarium"]);
const publicPlaces = new Set(["park", "garden", "viewpoint", "monument"]);

export function buildSchedule(
  trip: PlanTrip,
  places: Place[] = [],
  forecast: ForecastDay[] = [],
  accommodation?: Point,
) {
  const fallback = itinerary(trip);
  const remaining = new Map(
    places.map((place) => [place.title.trim().toLocaleLowerCase("en"), place]),
  );
  const preferred = new Set(
    trip.interests.split(",").flatMap((interest) => matches[interest] ?? []),
  );
  const start = accommodation ?? trip;
  const mode = routeMode(trip.transportation);
  const limitedBudget =
    trip.style === "Budget" ||
    trip.budget === 0 ||
    (trip.currency === "EUR" &&
      trip.budget /
        (currencyScale(trip.currency) *
          trip.travelers *
          Math.max(fallback.length, 1)) <
        45);
  const packing = new Set<string>();
  const days = fallback.map((day) => {
    const weather = forecast.find((item) => item.date === day.date);
    const rain = (weather?.rain ?? 0) >= 60;
    const cold = weather?.minimum != null && weather.minimum <= 6;
    const hot = weather?.maximum != null && weather.maximum >= 32;
    if (rain) packing.add("Pack an umbrella or rain jacket");
    if (cold) packing.add("Pack a warm layer for forecast temperatures");
    if (hot) packing.add("Pack sun protection and a refillable water bottle");
    const suggestion = (
      title: string,
      startMinute: number,
      duration: number,
      category: string,
      fixedTime = false,
    ): PlannedActivity => ({
      title,
      startMinute,
      duration,
      category,
      fixedTime,
      position: 0,
      period: timeOfDay(startMinute),
      transportation: trip.transportation,
      notes: "",
      description:
        "General planning suggestion. Confirm local details before setting out.",
      latitude: null,
      longitude: null,
      origin: "generated",
      sourceName: null,
      sourceUrl: null,
      plannedFor: trip.destination,
    });
    if (!remaining.size) {
      const activities = day.activities.map((item, index) => ({
        ...suggestion(
          rain && index === 1
            ? "Look for an indoor museum or gallery"
            : item.title,
          periodMinute[item.period],
          item.duration,
          rain && index === 1 ? "museum" : "suggestion",
          index === 2,
        ),
        position: index,
      }));
      return { date: day.date, activities };
    }
    let previous: Point = start;
    const choices: PlannedActivity[] = [];
    function choose(earliest: number, endBy: number, lastEnd: number) {
      const scored = [...remaining.entries()]
        .map(([key, place]) => ({
          key,
          place,
          score:
            (preferred.has(place.category) ? 5 : 0) +
            (rain || hot ? (indoors.has(place.category) ? 6 : -2) : 0) +
            (limitedBudget && publicPlaces.has(place.category) ? 2 : 0) -
            1.7 * distanceKm(previous, place),
        }))
        .sort(
          (a, b) =>
            b.score - a.score || a.place.title.localeCompare(b.place.title),
        );
      for (const { key, place } of scored) {
        const travel = routeEstimate([previous, place], mode).minutes;
        const minute =
          Math.ceil(Math.max(earliest, lastEnd + travel + 15) / 5) * 5;
        const duration = indoors.has(place.category) ? 75 : 55;
        if (minute + duration > endBy) continue;
        remaining.delete(key);
        previous = place;
        choices.push({
          ...suggestion(place.title, minute, duration, place.category),
          latitude: place.latitude,
          longitude: place.longitude,
          sourceName: "OpenStreetMap",
          sourceUrl: place.sourceUrl ?? null,
          description:
            rain && !indoors.has(place.category)
              ? "Rain is possible on this date. Consider an indoor alternative and check access before visiting."
              : "Named place from OpenStreetMap. Check opening hours, admissions and access with the venue.",
        });
        return minute + duration;
      }
      return lastEnd;
    }
    let end = choose(trip.pace === "Relaxed" ? 600 : 540, 765, 480);
    if (trip.pace === "Intensive") end = choose(630, 765, end);
    choices.push(suggestion("Lunch break", 780, 60, "meal", true));
    end = choose(855, 1080, 840);
    if (trip.pace !== "Relaxed") choose(945, 1095, end);
    choices.push(suggestion(day.activities[2].title, 1125, 65, "meal", true));
    if (choices.length === 2)
      choices.unshift(
        suggestion(
          rain
            ? "Look for an indoor museum or gallery"
            : day.activities[0].title,
          570,
          75,
          "suggestion",
        ),
      );
    return {
      date: day.date,
      activities: choices.map((item, position) => ({ ...item, position })),
    };
  });
  return { days, packing: [...packing], hasPlaces: places.length > 0 };
}

type Timing = {
  title: string;
  period: string;
  startMinute: number | null;
  duration: number;
  latitude: number | null;
  longitude: number | null;
  locked?: boolean;
  fixedTime?: boolean;
};
export function scheduledStart(item: Pick<Timing, "startMinute" | "period">) {
  return item.startMinute ?? periodMinute[item.period] ?? 540;
}
export function retime<T extends Timing>(items: T[], transport: string) {
  let end = items.length ? scheduledStart(items[0]) : 540;
  return items.map((item, index) => {
    const previous = items[index - 1];
    const travel =
      previous && hasPoint(previous) && hasPoint(item)
        ? routeEstimate([previous, item], routeMode(transport)).minutes
        : 0;
    const startMinute =
      item.locked || item.fixedTime
        ? scheduledStart(item)
        : Math.min(
            1439,
            Math.ceil((end + (index ? Math.max(10, travel) : 0)) / 5) * 5,
          );
    end = startMinute + item.duration;
    return { ...item, position: index, startMinute };
  });
}
export function scheduleWarnings(items: Timing[], transport: string) {
  const issues: string[] = [];
  for (const [index, item] of items.entries()) {
    const previous = items[index - 1];
    const start = scheduledStart(item);
    if (start + item.duration > 1440)
      issues.push(`${item.title} ends after midnight.`);
    if (!previous) continue;
    const gap = start - scheduledStart(previous) - previous.duration;
    if (gap < 0) issues.push(`${previous.title} overlaps ${item.title}.`);
    else if (
      hasPoint(previous) &&
      hasPoint(item) &&
      routeEstimate([previous, item], routeMode(transport)).minutes > gap
    )
      issues.push(`Allow more travel time before ${item.title}.`);
  }
  return issues;
}

export function calendarDate(timeZone: string, now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  return ["year", "month", "day"]
    .map((type) => parts.find((part) => part.type === type)?.value)
    .join("-");
}
export const inclusiveDuration = (start: string, end: string) =>
  dates(start, end).length;
