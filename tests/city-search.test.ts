import { expect, it } from "vitest";
import {
  localCityMatches,
  localCountryMatches,
  matchCities,
  normalizeCityName,
} from "../lib/city-search";

it("offers prefix matches from the first letter and folds accents and case", () => {
  const firstLetter = localCityMatches("b");
  expect(firstLetter.length).toBeGreaterThan(1);
  expect(
    firstLetter.every((city) => normalizeCityName(city.name).startsWith("b")),
  ).toBe(true);
  expect(localCityMatches(" sAo   P ")[0]?.name).toBe("São Paulo");
  expect(localCityMatches("RÍG")[0]).toMatchObject({
    name: "Riga",
    country: "Latvia",
  });
  expect(localCityMatches("celona")).toEqual([]);
});

it("keeps the curated city when the provider returns the same GeoNames ID", () => {
  const local = localCityMatches("Paris, France");
  const paris = local[0];
  expect(paris.catalogId).toBe("paris");
  const merged = matchCities("Paris, France", [
    paris,
    { ...paris, catalogId: undefined, latitude: 48.85341 },
    { ...paris, id: 4717560, country: "United States", admin1: "Texas" },
  ]);
  expect(merged).toEqual([paris]);
  expect(localCountryMatches("Latvia")[0]?.name).toBe("Riga");
});
