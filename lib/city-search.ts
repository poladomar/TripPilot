import catalog from "./catalog.json";
import cityIndex from "./city-index.json";
import { distanceKm } from "./routing";

export type TripLocation = {
  destination: string;
  latitude: number;
  longitude: number;
};

export function changedDestination(before: TripLocation, after: TripLocation) {
  return (
    normalizeCityName(before.destination) !==
      normalizeCityName(after.destination) || distanceKm(before, after) > 0.6
  );
}

export type SearchCity = {
  id: number;
  name: string;
  country?: string;
  admin1?: string;
  latitude: number;
  longitude: number;
  catalogId?: string;
};

const catalogIds: Record<string, number> = {
  lisbon: 2267057,
  kyoto: 1857910,
  rome: 3169070,
  paris: 2988507,
  "new-york": 5128581,
  "cape-town": 3369157,
  riga: 456172,
  tallinn: 588409,
  vilnius: 593116,
  warsaw: 756135,
  prague: 3067696,
  budapest: 3054643,
  vienna: 2761369,
  berlin: 2950159,
  amsterdam: 2759794,
  london: 2643743,
  barcelona: 3128760,
  madrid: 3117735,
  milan: 3173435,
  istanbul: 745044,
  baku: 587084,
  dubai: 292223,
  tokyo: 1850147,
};
const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
const rows = cityIndex as [number, string, string, number, number, string][];
const indexedCities: SearchCity[] = rows.map(
  ([id, name, countryCode, latitude, longitude, admin1]) => ({
    id,
    name,
    country: regionNames.of(countryCode),
    admin1,
    latitude,
    longitude,
  }),
);
export const curatedCities: SearchCity[] = catalog.map(
  ({ id: catalogId, name, country, latitude, longitude }) => ({
    id: catalogIds[catalogId],
    catalogId,
    name,
    country,
    latitude,
    longitude,
  }),
);

export function normalizeCityName(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Mark}/gu, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

export function cityQuery(value: string) {
  const [name, country = ""] = value.split(",", 2);
  return { name: name.trim(), country: country.trim() };
}

export function matchCities(query: string, cities: readonly SearchCity[]) {
  const search = cityQuery(query);
  const prefix = normalizeCityName(search.name);
  const country = normalizeCityName(search.country);
  if (!prefix) return [];

  const matches = new Map<number, SearchCity>();
  const exact = new Set<number>();
  for (const city of cities) {
    const name = normalizeCityName(city.name);
    if (
      !matches.has(city.id) &&
      name.startsWith(prefix) &&
      (!country || normalizeCityName(city.country ?? "").startsWith(country))
    ) {
      matches.set(city.id, city);
      if (name === prefix) exact.add(city.id);
    }
  }
  return [...matches.values()]
    .sort((a, b) => Number(exact.has(b.id)) - Number(exact.has(a.id)))
    .slice(0, 8);
}

export function localCityMatches(query: string) {
  return matchCities(query, [...curatedCities, ...indexedCities]);
}

export function localCountryMatches(query: string) {
  const country = normalizeCityName(query);
  if (!country) return [];
  return indexedCities
    .filter((city) => normalizeCityName(city.country ?? "") === country)
    .slice(0, 8);
}

export function cityLocation(city: SearchCity): TripLocation {
  return {
    destination: [city.name, city.country].filter(Boolean).join(", "),
    latitude: city.latitude,
    longitude: city.longitude,
  };
}

export function catalogDestination(destination: string) {
  const label = normalizeCityName(destination);
  return catalog.find(
    ({ name, country }) => normalizeCityName(`${name}, ${country}`) === label,
  );
}

export function cityArea(city: SearchCity) {
  const name = normalizeCityName(city.name);
  const country = normalizeCityName(city.country ?? "");
  const admin = normalizeCityName(city.admin1 ?? "");
  return [
    admin && admin !== name && admin !== country ? city.admin1 : "",
    city.country,
  ]
    .filter(Boolean)
    .join(", ");
}
