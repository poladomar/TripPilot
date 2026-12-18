import catalog from "@/lib/catalog.json";
import Link from "next/link";
import { destinationDetails } from "@/lib/catalog-details";
import { WeatherPanel, AttractionList } from "@/components/travel-data";

export const metadata = {
  title: "Compare destinations",
  description:
    "Compare up to three TripPilot destinations by weather, currency and available places.",
  alternates: { canonical: "/destinations/compare" },
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ city?: string | string[] }>;
}) {
  const params = await searchParams;
  const picked = params.city
    ? Array.isArray(params.city)
      ? params.city
      : [params.city]
    : [];
  const ids = [
    ...new Set(picked.filter((id) => catalog.some((city) => city.id === id))),
  ].slice(0, 3);
  const cities = ids.flatMap((id) => catalog.filter((city) => city.id === id));
  return (
    <div className="shell page stack">
      <Link href="/destinations" className="text-link">
        ← Explore destinations
      </Link>
      <h1>Compare destinations</h1>
      <form action="/destinations/compare" className="panel form">
        <div className="grid">
          {[0, 1, 2].map((index) => (
            <label key={index} className="field">
              Destination {index + 1}
              <select name="city" defaultValue={ids[index] ?? ""}>
                <option value="">Choose a city</option>
                {catalog.map((city) => (
                  <option key={city.id} value={city.id}>
                    {city.name}, {city.country}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <button className="button primary">Compare destinations</button>
      </form>
      {!cities.length && (
        <p>
          Choose up to three cities to compare their weather and travel
          information.
        </p>
      )}
      <div className="grid">
        {cities.map((city) => {
          const details = destinationDetails[city.id];
          return (
            <article className="stack" key={city.id}>
              <div className="panel stack tight">
                <h2>
                  <Link className="text-link" href={`/destinations/${city.id}`}>
                    {city.name}, {city.country}
                  </Link>
                </h2>
                <p>{city.description}</p>
                <p>
                  {details.currency} · {details.timeZone}
                </p>
                <p>{details.interests.join(" · ")}</p>
              </div>
              <WeatherPanel
                latitude={city.latitude}
                longitude={city.longitude}
                compact
              />
              <AttractionList
                latitude={city.latitude}
                longitude={city.longitude}
              />
            </article>
          );
        })}
      </div>
    </div>
  );
}
