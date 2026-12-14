import type { Prisma } from "@prisma/client";
import { attractions, weather } from "./services";
import { buildSchedule, type ForecastDay } from "./schedule";
import type { Place } from "./planning";
import type { Point } from "./routing";

export function forecastDays(
  forecast: Awaited<ReturnType<typeof weather>>,
): ForecastDay[] {
  return forecast.daily.time.map((date, index) => ({
    date,
    rain: forecast.daily.precipitation_probability_max[index],
    minimum: forecast.daily.temperature_2m_min[index],
    maximum: forecast.daily.temperature_2m_max[index],
  }));
}

async function availableWithin<T>(
  read: Promise<T>,
  fallback: T,
  ms = 5000,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      read.catch(() => fallback),
      new Promise<T>((resolve) => {
        timer = setTimeout(() => resolve(fallback), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export async function planTrip(
  input: Parameters<typeof buildSchedule>[0],
  accommodation?: Point,
  exclude: string[] = [],
) {
  const [places, prediction] = await Promise.all([
    availableWithin<Place[]>(attractions(input.latitude, input.longitude), []),
    availableWithin(weather(input.latitude, input.longitude), null),
  ]);
  const excluded = new Set(exclude.map((title) => title.toLowerCase()));
  return {
    ...buildSchedule(
      input,
      places.filter((place) => !excluded.has(place.title.toLowerCase())),
      prediction ? forecastDays(prediction) : [],
      accommodation,
    ),
    timeZone: prediction?.timezone ?? null,
  };
}

export function createDays(
  days: ReturnType<typeof buildSchedule>["days"],
): Prisma.ItineraryDayCreateWithoutTripInput[] {
  return days.map((day) => ({
    date: day.date,
    activities: { create: day.activities },
  }));
}
