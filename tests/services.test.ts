import { afterEach, expect, it, vi } from "vitest";
const cache = vi.hoisted(() => ({
  findUnique: vi.fn<() => Promise<{ expiresAt: Date; value: string } | null>>(async () => null),
  upsert: vi.fn(async () => undefined),
  deleteMany: vi.fn(async () => ({ count: 0 })),
}));
vi.mock("../lib/db", () => ({ db: { apiCache: cache } }));
vi.mock("../lib/limits", () => ({ allow: () => true }));
import { attractions, exchange, searchPlaces, weather } from "../lib/services";
import { roadRoute } from "../lib/road-routes";
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});
const routeStops = [
  { latitude: 38.72, longitude: -9.14 },
  { latitude: 38.71, longitude: -9.12 },
];

it("keeps straight-line mode available when the routing URL is invalid", async () => {
  vi.stubEnv("OSRM_WALKING_URL", "invalid URL");
  await expect(roadRoute(routeStops, "Walking")).resolves.toBeNull();
  expect(cache.findUnique).not.toHaveBeenCalled();
});

it("returns road geometry and per-stop timing from a configured routing profile", async () => {
  vi.stubEnv("OSRM_WALKING_URL", "http://127.0.0.1:5001");
  const fetch = vi.fn().mockResolvedValue(Response.json({
    code: "Ok",
    routes: [{
      distance: 2800,
      duration: 2160,
      geometry: { coordinates: [[-9.14, 38.72], [-9.13, 38.719], [-9.12, 38.71]] },
      legs: [{ distance: 2800, duration: 2160 }],
    }],
  }));
  vi.stubGlobal("fetch", fetch);
  await expect(roadRoute(routeStops, "Walking")).resolves.toEqual({
    path: [[38.72, -9.14], [38.719, -9.13], [38.71, -9.12]],
    km: 2.8,
    minutes: 36,
    legs: [{ km: 2.8, minutes: 36 }],
  });
  expect((fetch.mock.calls[0][0] as URL).origin).toBe("http://127.0.0.1:5001");
});
it("uses valid cached results without making another upstream request", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  cache.findUnique.mockResolvedValue({
    expiresAt: new Date(Date.now() + 10000),
    value: JSON.stringify({ date: "2026-01-02", rates: { USD: 1.16 } }),
  });
  await expect(exchange("EUR", "USD")).resolves.toEqual({
    rate: 1.16,
    date: "2026-01-02",
  });
  expect(fetch).not.toHaveBeenCalled();
});
it("rejects provider failures and malformed responses without caching either", async () => {
  cache.findUnique.mockResolvedValue(null);
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ results: [{ name: "Invalid" }] }));
  vi.stubGlobal("fetch", fetch);
  await expect(searchPlaces("Lisbon")).rejects.toThrow("Provider unavailable");
  await expect(searchPlaces("Lisbon")).rejects.toThrow();
  expect(cache.upsert).not.toHaveBeenCalled();
});
it("filters fuzzy and non-city geocoding results before returning suggestions", async () => {
  cache.findUnique.mockResolvedValue(null);
  const point = { latitude: 41.39, longitude: 2.16, country: "Spain" };
  const fetch = vi.fn().mockResolvedValue(
    Response.json({
      results: [
        { ...point, id: 1, name: "Barcelona", feature_code: "PPLA" },
        { ...point, id: 2, name: "Sant Barto", feature_code: "PPL" },
        { ...point, id: 3, name: "Barcelonès", feature_code: "ADM3" },
      ],
    }),
  );
  vi.stubGlobal("fetch", fetch);
  const results = await searchPlaces("  BAR  ");
  expect(results.map((city) => city.name)).toEqual(["Barcelona"]);
  expect((fetch.mock.calls[0][0] as URL).searchParams.get("name")).toBe("bar");
});
it("rejects unsupported currency before any provider call", async () => {
  await expect(exchange("XYZ", "EUR")).rejects.toThrow();
  expect(cache.findUnique).not.toHaveBeenCalled();
});
it("tries the secondary attraction endpoint when the primary returns a provider error document", async () => {
  cache.findUnique.mockResolvedValue(null);
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(new Response("<html>Provider error</html>"))
    .mockResolvedValueOnce(
      Response.json({
        elements: [
          {
            lat: 38,
            lon: -9,
            tags: { name: "Local museum", tourism: "museum" },
          },
        ],
      }),
    );
  vi.stubGlobal("fetch", fetch);
  await expect(attractions(38, -9)).resolves.toEqual([
    { title: "Local museum", category: "museum", latitude: 38, longitude: -9 },
  ]);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(cache.upsert).toHaveBeenCalledTimes(1);
});

it("keeps recent validated attraction listings when both providers are unavailable", async () => {
  cache.findUnique.mockResolvedValue({
    expiresAt: new Date(Date.now() - 3_600_000),
    value: JSON.stringify({
      elements: [{ lat: 38, lon: -9, tags: { name: "Local museum", tourism: "museum" } }],
    }),
  });
  const fetch = vi.fn(async () => new Response(null, { status: 503 }));
  vi.stubGlobal("fetch", fetch);
  await expect(attractions(38, -9)).resolves.toEqual([
    { title: "Local museum", category: "museum", latitude: 38, longitude: -9 },
  ]);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(cache.upsert).not.toHaveBeenCalled();
});

const forecast = {
  timezone: "Europe/Riga",
  current: { time: "2026-12-18T12:15", temperature_2m: 4, weather_code: 3, wind_speed_10m: 12 },
  daily: {
    time: ["2026-12-18"], temperature_2m_max: [5], temperature_2m_min: [2],
    precipitation_probability_max: [40], wind_speed_10m_max: [20], weather_code: [3],
    sunrise: ["2026-12-18T09:00"], sunset: ["2026-12-18T15:40"],
  },
};

it("returns a validated live forecast when the cache cannot be written", async () => {
  cache.upsert.mockRejectedValueOnce(new Error("Cache temporarily unavailable"));
  vi.stubGlobal("fetch", vi.fn(async () => Response.json(forecast)));
  await expect(weather(56.95, 24.11)).resolves.toEqual(forecast);
});

it("keeps expired forecasts out of live results and rejects invalid forecast data", async () => {
  cache.findUnique.mockResolvedValue({
    expiresAt: new Date(Date.now() - 1000),
    value: JSON.stringify(forecast),
  });
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ ...forecast, timezone: "Unknown/Time" })));
  await expect(weather(56.95, 24.11)).rejects.toThrow();
  expect(cache.upsert).not.toHaveBeenCalled();
});
