import { z } from "zod";
import { db } from "./db";
import { currencies, type Place } from "./planning";
import { allow } from "./auth";
import { cityQuery, matchCities } from "./city-search";
const pending = new Map<string, Promise<unknown>>();
async function fetchValidated<T>(url: URL, schema: z.ZodType<T>) {
  const overpass =
    url.hostname.startsWith("overpass.") || url.hostname === "maps.vk.com";
  if (
    !allow(
      "provider:" + (overpass ? "overpass" : url.hostname),
      overpass ? 12 : 120,
    )
  )
    throw new Error("Provider request limit reached");
  const response = await fetch(url, {
    signal: AbortSignal.timeout(overpass ? 12000 : 7000),
    cache: "no-store",
    headers: {
      Accept: "application/json",
      "User-Agent": "TripPilot/1.0 (coursework travel planner)",
    },
  });
  if (!response.ok) throw new Error("Provider unavailable");
  return schema.parse(await response.json());
}
export async function cached<T>(
  key: string,
  url: URL,
  schema: z.ZodType<T>,
  ttl: number,
  fallback?: URL,
) {
  const item = await db.apiCache.findUnique({ where: { key } });
  if (item && item.expiresAt.getTime() > Date.now())
    return schema.parse(JSON.parse(item.value));
  const previous = pending.get(key);
  if (previous) return previous as Promise<T>;
  const request = (async () => {
    const value = await fetchValidated(url, schema).catch((error: unknown) => {
      if (fallback) return fetchValidated(fallback, schema);
      throw error;
    });
    await db.apiCache.upsert({
      where: { key },
      create: {
        key,
        value: JSON.stringify(value),
        expiresAt: new Date(Date.now() + ttl),
      },
      update: {
        value: JSON.stringify(value),
        expiresAt: new Date(Date.now() + ttl),
      },
    });
    return value;
  })();
  pending.set(key, request);
  try {
    return await request;
  } finally {
    pending.delete(key);
  }
}
function coordinate(bound: number) {
  const numericText = z.string().trim().min(1).transform(Number);
  return z
    .union([z.number(), numericText])
    .pipe(z.number().min(-bound).max(bound));
}
export const coordinates = z.object({
  latitude: coordinate(90),
  longitude: coordinate(180),
});
function locationKey(lat: number, lon: number) {
  return lat.toFixed(3) + "," + lon.toFixed(3);
}
export async function searchPlaces(query: string) {
  const key = cityQuery(query).name.toLowerCase();
  if (key.length < 2) return [];
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.search = new URLSearchParams({
    name: key,
    count: "24",
    language: "en",
  }).toString();
  const data = await cached(
    "geo:city:" + key,
    url,
    z.object({
      results: z
        .array(
          coordinates.extend({
            id: z.number(),
            name: z.string(),
            country: z.string().optional(),
            admin1: z.string().optional(),
            feature_code: z.string(),
          }),
        )
        .optional(),
    }),
    86400000,
  );
  return matchCities(
    query,
    (data.results ?? []).filter((place) =>
      /^PPL(?:A[1-5]?|C|G)?$/.test(place.feature_code),
    ),
  );
}
const numberOrNull = z.number().nullable();
export async function weather(lat: number, lon: number) {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.search = new URLSearchParams({
    latitude: lat.toFixed(3),
    longitude: lon.toFixed(3),
    current: "temperature_2m,weather_code,wind_speed_10m",
    daily:
      "temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code",
    timezone: "auto",
    forecast_days: "16",
  }).toString();
  return cached(
    "weather:" + locationKey(lat, lon),
    url,
    z.object({
      current: z.object({
        time: z.string(),
        temperature_2m: numberOrNull,
        weather_code: numberOrNull,
        wind_speed_10m: numberOrNull,
      }),
      daily: z.object({
        time: z.array(z.string()),
        temperature_2m_max: z.array(numberOrNull),
        temperature_2m_min: z.array(numberOrNull),
        precipitation_probability_max: z.array(numberOrNull),
        weather_code: z.array(numberOrNull),
      }),
    }),
    1800000,
  );
}
export async function attractions(lat: number, lon: number): Promise<Place[]> {
  const query = encodeURIComponent(
    '[out:json][timeout:5];nwr["tourism"~"^(museum|attraction|viewpoint|gallery|zoo)$"]["name"](around:3500,' +
      locationKey(lat, lon) +
      ");out center 30;",
  );
  const url = new URL(
    "https://maps.vk.com/osm/tools/overpass/api/interpreter?data=" + query,
  );
  const fallback = new URL(
    "https://overpass.private.coffee/api/interpreter?data=" + query,
  );
  const shape = coordinates;
  const element = z.object({
    lat: z.number().optional(),
    lon: z.number().optional(),
    center: z.object({ lat: z.number(), lon: z.number() }).optional(),
    tags: z.object({ name: z.string(), tourism: z.string() }),
  });
  const data = await cached(
    "attractions:" + locationKey(lat, lon),
    url,
    z.object({ elements: z.array(element), remark: z.never().optional() }),
    86400000,
    fallback,
  );
  return data.elements
    .flatMap((item) => {
      const result = shape.safeParse({
        latitude: item.lat ?? item.center?.lat,
        longitude: item.lon ?? item.center?.lon,
      });
      return result.success
        ? [
            {
              title: item.tags.name,
              category: item.tags.tourism,
              ...result.data,
            },
          ]
        : [];
    })
    .filter(
      (item, index, list) =>
        list.findIndex((other) => other.title === item.title) === index,
    );
}
export async function exchange(from: string, to: string) {
  const [base, target] = z
    .tuple([z.enum(currencies), z.enum(currencies)])
    .parse([from, to]);
  if (base === target) return { rate: 1, date: null };
  const url = new URL("https://api.frankfurter.dev/v1/latest");
  url.search = new URLSearchParams({ base, symbols: target }).toString();
  const data = await cached(
    "rate:" + base + ":" + target,
    url,
    z.object({
      date: z.string(),
      rates: z.record(z.string(), z.number().positive()),
    }),
    21600000,
  );
  if (!data.rates[target]) throw new Error("Rate missing");
  return { rate: data.rates[target], date: data.date };
}
