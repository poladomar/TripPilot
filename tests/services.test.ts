import { afterEach, expect, it, vi } from "vitest";
const cache = vi.hoisted(() => ({
  findUnique: vi.fn(),
  upsert: vi.fn(),
  deleteMany: vi.fn(async () => ({ count: 0 })),
}));
vi.mock("../lib/db", () => ({ db: { apiCache: cache } }));
vi.mock("../lib/limits", () => ({ allow: () => true }));
import { attractions, exchange, searchPlaces } from "../lib/services";
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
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
