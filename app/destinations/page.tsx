import { Suspense } from "react";
import Link from "next/link";
import catalog from "@/lib/catalog.json";
import { DestinationCard } from "@/components/destination-card";
import { PublicCitySearch } from "@/components/city-autocomplete";
import { searchPlaces } from "@/lib/services";
import { interests, styles } from "@/lib/planning";
import { destinationDetails } from "@/lib/catalog-details";
import {
  cityArea,
  cityLocation,
  cityQuery,
  curatedCities,
  localCityMatches,
  localCountryMatches,
  matchCities,
  normalizeCityName,
} from "@/lib/city-search";
export const metadata = {
  title: "Explore destinations",
  description:
    "Search for a city or filter destinations by country, region and travel style.",
  alternates: { canonical: "/destinations" },
  openGraph: {
    title: "Explore destinations",
    description: "Find a city for your next trip.",
    url: "/destinations",
  },
};

async function CityResults({
  query,
  shown,
}: {
  query: string;
  shown: number[];
}) {
  const countryResults = localCountryMatches(query);
  const local = localCityMatches(query);
  const live =
    countryResults.length || cityQuery(query).name.length < 3
      ? []
      : await searchPlaces(query).catch(() => null);
  const results = countryResults.length
    ? countryResults
    : matchCities(query, [...local, ...(live ?? [])]);
  const additional = results.filter((city) => !shown.includes(city.id));
  if (!additional.length && shown.length) return null;

  return (
    <section className="panel stack tight">
      <h2>
        {countryResults.length ? "Cities by country" : "City search results"}
      </h2>
      {live === null && <p>Live search is temporarily unavailable.</p>}
      {!additional.length && <p>No cities start with that name.</p>}
      <ul>
        {additional.map((city) => {
          const location = cityLocation(city);
          const params = new URLSearchParams({
            destination: location.destination,
            latitude: String(location.latitude),
            longitude: String(location.longitude),
          });
          return (
            <li className="list-row" key={city.id}>
              <div>
                <strong>{city.name}</strong>
                <p>{cityArea(city)}</p>
              </div>
              <Link className="text-link" href={"/trips/new?" + params}>
                Plan a trip
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    region?: string;
    style?: string;
    country?: string;
    interest?: string;
    type?: string;
    budget?: string;
    season?: string;
  }>;
}) {
  const params = await searchParams;
  const query =
    typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const { name, country } = cityQuery(query);
  const prefix = normalizeCityName(name);
  const countryPrefix = normalizeCityName(country);
  const region = typeof params.region === "string" ? params.region : "";
  const style = typeof params.style === "string" ? params.style : "";
  const countryFilter =
    typeof params.country === "string" ? params.country : "";
  const interest = typeof params.interest === "string" ? params.interest : "";
  const type = typeof params.type === "string" ? params.type : "";
  const budget = typeof params.budget === "string" ? params.budget : "";
  const season = typeof params.season === "string" ? params.season : "";
  const cities = catalog.filter((city) => {
    const cityCountry = normalizeCityName(city.country);
    const matchesQuery =
      (normalizeCityName(city.name).startsWith(prefix) &&
        cityCountry.startsWith(countryPrefix)) ||
      (!countryPrefix && cityCountry.includes(prefix));
    return (
      matchesQuery &&
      (!region || city.region === region) &&
      (!style || city.styles.split(",").includes(style)) &&
      (!countryFilter || city.country === countryFilter) &&
      (!interest ||
        destinationDetails[city.id]?.interests.includes(interest)) &&
      (!type || destinationDetails[city.id]?.type === type) &&
      (!budget || city.styles.split(",").includes(budget)) &&
      (!season || destinationDetails[city.id]?.season === season)
    );
  });
  const showCityResults =
    prefix &&
    !region &&
    !style &&
    !countryFilter &&
    !interest &&
    !type &&
    !budget &&
    !season;
  const shown = curatedCities
    .filter((city) => cities.some((item) => item.id === city.catalogId))
    .map((city) => city.id);
  return (
    <div className="shell page stack">
      <h1>Explore destinations</h1>
      <form className="panel form" action="/destinations">
        <div className="grid destination-filters">
          <PublicCitySearch key={query} initialValue={query} />
          <label className="field">
            Region
            <select name="region" defaultValue={region}>
              <option value="">All regions</option>
              {[...new Set(catalog.map((city) => city.region))].map(
                (region) => (
                  <option key={region}>{region}</option>
                ),
              )}
            </select>
          </label>
          <label className="field">
            Country
            <select name="country" defaultValue={countryFilter}>
              <option value="">All countries</option>
              {[...new Set(catalog.map((city) => city.country))]
                .sort()
                .map((country) => (
                  <option key={country}>{country}</option>
                ))}
            </select>
          </label>
        </div>
        <details open={Boolean(interest || type || budget || season || style) || undefined}>
          <summary>More filters</summary>
          <div className="grid destination-filters">
            <label className="field">
              Interest
              <select name="interest" defaultValue={interest}>
                <option value="">All interests</option>
                {interests.map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </label>
            <label className="field">
              Destination type
              <select name="type" defaultValue={type}>
                <option value="">All types</option>
                <option>City break</option>
                <option>Coastal city</option>
              </select>
            </label>
            <label className="field">
              Budget ideas
              <select name="budget" defaultValue={budget}>
                <option value="">Any budget</option>
                <option>Budget</option>
                <option>Luxury</option>
              </select>
            </label>
            <label className="field">
              Season
              <select name="season" defaultValue={season}>
                <option value="">Any season</option>
                <option>Spring</option>
              </select>
            </label>
            <label className="field">
              Travel style
              <select name="style" defaultValue={style}>
                <option value="">All styles</option>
                {styles.map((style) => (
                  <option key={style}>{style}</option>
                ))}
              </select>
            </label>
          </div>
        </details>
        <div className="row">
          <button className="button primary">Search destinations</button>
          <Link className="text-link" href="/destinations">
            Clear search and filters
          </Link>
          <Link className="text-link" href="/destinations/compare">
            Compare destinations
          </Link>
        </div>
      </form>
      {cities.length ? (
        <div className="grid">
          {cities.map((item) => (
            <DestinationCard key={item.id} item={item} />
          ))}
        </div>
      ) : !showCityResults ? (
        <p>No destinations match these filters.</p>
      ) : null}
      {showCityResults && (
        <Suspense fallback={<p role="status">Loading city results…</p>}>
          <CityResults query={query} shown={shown} />
        </Suspense>
      )}
    </div>
  );
}
