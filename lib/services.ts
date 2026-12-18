import { z } from "zod";
import { db } from "./db";
import { currencies, type Place } from "./planning";
import { allow } from "./limits";
import { cityQuery, matchCities } from "./city-search";
const pending = new Map<string, Promise<unknown>>();
const attractionCachePrefix = "attractions:v2:";
const attractionGrace = 2 * 86_400_000;
const maxResponseBytes = 1_000_000;
let lastPrune = 0;
async function fetchValidated<T>(url: URL, schema: z.ZodType<T>) {
  if (process.env.TRIPPILOT_DISABLE_UPSTREAM === "1")
    throw new Error("Provider unavailable");
  const overpass =
    url.hostname.startsWith("overpass.") || url.hostname === "maps.vk.com";
  const provider = overpass ? "overpass" : url.hostname;
  if (
    !allow("provider:minute:" + provider, overpass ? 10 : 120) ||
    !allow("provider:day:" + provider, overpass ? 1500 : 6500, 86_400_000)
  )
    throw new Error("Provider request limit reached");
  const response = await fetch(url, {
    signal: AbortSignal.timeout(overpass ? 6500 : 7000),
    redirect: "error",
    cache: "no-store",
    headers: {
      Accept: "application/json",
      "User-Agent": "TripPilot/1.0 (travel planner)",
    },
  });
  if (
    !response.ok ||
    response.headers.get("content-type")?.startsWith("text/html") ||
    Number(response.headers.get("content-length")) > maxResponseBytes
  ) {
    await response.body?.cancel().catch(() => undefined);
    throw new Error("Provider unavailable");
  }
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Provider returned no data");
  const decoder = new TextDecoder();
  let body = "",
    bytes = 0;
  try {
    for (
      let chunk = await reader.read();
      !chunk.done;
      chunk = await reader.read()
    ) {
      bytes += chunk.value.byteLength;
      if (bytes > maxResponseBytes) throw new Error("Provider response was too large");
      body += decoder.decode(chunk.value, { stream: true });
    }
    return schema.parse(JSON.parse(body + decoder.decode()));
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}
export async function cached<T>(
  key: string,
  url: URL,
  schema: z.ZodType<T>,
  { ttl, fallback, staleFor = 0 }: { ttl: number; fallback?: URL; staleFor?: number },
) {
  const item = await db.apiCache.findUnique({ where: { key } }).catch(() => null);
  const now = Date.now();
  let saved: T | undefined;
  if (item && item.expiresAt.getTime() + staleFor > now) {
    try {
      saved = schema.parse(JSON.parse(item.value));
    } catch {
      /* Refresh an incompatible cache entry. */
    }
    if (saved !== undefined && item.expiresAt.getTime() > now) return saved;
  }
  const previous = pending.get(key);
  if (previous) return previous as Promise<T>;
  if (pending.size >= 100) {
    if (saved !== undefined) return saved;
    throw new Error("Travel data is busy");
  }
  const request = (async () => {
    let value: T;
    try {
      value = await fetchValidated(url, schema).catch((error: unknown) => {
        if (fallback) return fetchValidated(fallback, schema);
        throw error;
      });
    } catch (error) {
      if (saved !== undefined) return saved;
      throw error;
    }
    if (Date.now() - lastPrune > 60 * 60 * 1000) {
      lastPrune = Date.now();
      await db.apiCache
        .deleteMany({
          where: {
            expiresAt: { lt: new Date(lastPrune) },
            OR: [
              { NOT: { key: { startsWith: attractionCachePrefix } } },
              { expiresAt: { lt: new Date(lastPrune - attractionGrace) } },
            ],
          },
        })
        .catch(() => undefined);
    }
    const stored = { value: JSON.stringify(value), expiresAt: new Date(Date.now() + ttl) };
    await db.apiCache.upsert({ where: { key }, create: { key, ...stored }, update: stored })
      .catch(() => undefined);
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
            id: z.number().int().positive(),
            name: z.string().max(120),
            country: z.string().max(100).optional(),
            admin1: z.string().max(120).optional(),
            feature_code: z.string(),
          }),
        )
        .max(100)
        .optional(),
    }),
    { ttl: 86_400_000 },
  );
  return matchCities(
    query,
    (data.results ?? []).filter((place) =>
      /^PPL(?:A[1-5]?|C|G)?$/.test(place.feature_code),
    ),
  );
}
const numberOrNull = z.number().nullable();
const localTime = z.iso.datetime({ local: true, precision: -1 });
const timeZone = z.string().max(80).refine((value) => {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
});
const dailyWeather = z
  .object({
    time: z.array(z.iso.date()).max(16),
    temperature_2m_max: z.array(numberOrNull),
    temperature_2m_min: z.array(numberOrNull),
    precipitation_probability_max: z.array(numberOrNull),
    wind_speed_10m_max: z.array(numberOrNull),
    weather_code: z.array(numberOrNull),
    sunrise: z.array(localTime.nullable()),
    sunset: z.array(localTime.nullable()),
  })
  .refine((data) =>
    Object.values(data).every((values) => values.length === data.time.length),
  );
const weatherSchema = z.object({
  timezone: timeZone,
  current: z.object({
    time: localTime,
    temperature_2m: numberOrNull,
    weather_code: numberOrNull,
    wind_speed_10m: numberOrNull,
  }),
  daily: dailyWeather,
});
export type Weather = z.infer<typeof weatherSchema>;
export async function weather(lat: number, lon: number) {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.search = new URLSearchParams({
    latitude: lat.toFixed(3),
    longitude: lon.toFixed(3),
    current: "temperature_2m,weather_code,wind_speed_10m",
    daily:
      "temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code,wind_speed_10m_max,sunrise,sunset",
    timezone: "auto",
    forecast_days: "16",
  }).toString();
  return cached(
    "weather:v2:" + locationKey(lat, lon),
    url,
    weatherSchema,
    { ttl: 1_800_000 },
  );
}
export async function attractions(lat: number, lon: number): Promise<Place[]> {
  const query = encodeURIComponent(
    '[out:json][timeout:5];(nwr["tourism"~"^(museum|attraction|viewpoint|gallery|zoo|aquarium)$"]["name"](around:3500,' +
      locationKey(lat, lon) +
      ');nwr["leisure"~"^(park|garden)$"]["name"](around:2600,' +
      locationKey(lat, lon) +
      ');nwr["historic"~"^(castle|monument|archaeological_site)$"]["name"](around:2600,' +
      locationKey(lat, lon) +
      "););out center 48;",
  );
  const url = new URL(
    "https://maps.vk.com/osm/tools/overpass/api/interpreter?data=" + query,
  );
  const fallback = new URL(
    "https://overpass.private.coffee/api/interpreter?data=" + query,
  );
  const shape = coordinates;
  const element = z.object({
    type: z.enum(["node", "way", "relation"]).optional(),
    id: z.number().int().positive().optional(),
    lat: z.number().optional(),
    lon: z.number().optional(),
    center: z.object({ lat: z.number(), lon: z.number() }).optional(),
    tags: z.object({
      name: z.string().trim().min(1).max(200),
      tourism: z.string().optional(),
      leisure: z.string().optional(),
      historic: z.string().optional(),
    }),
  });
  const data = await cached(
    attractionCachePrefix + locationKey(lat, lon),
    url,
    z.object({
      elements: z.array(z.unknown()).max(100),
      remark: z.never().optional(),
    }),
    { ttl: 86_400_000, fallback, staleFor: attractionGrace },
  );
  return data.elements
    .flatMap((entry) => {
      const parsed = element.safeParse(entry);
      if (!parsed.success) return [];
      const item = parsed.data;
      const result = shape.safeParse({
        latitude: item.lat ?? item.center?.lat,
        longitude: item.lon ?? item.center?.lon,
      });
      return result.success
        ? [
            {
              title: item.tags.name.slice(0, 120),
              category:
                item.tags.tourism ??
                item.tags.leisure ??
                item.tags.historic ??
                "attraction",
              ...(item.id && item.type
                ? {
                    sourceUrl: `https://www.openstreetmap.org/${item.type}/${item.id}`,
                  }
                : {}),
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
    { ttl: 21_600_000 },
  );
  if (!data.rates[target]) throw new Error("Rate missing");
  return { rate: data.rates[target], date: data.date };
}
