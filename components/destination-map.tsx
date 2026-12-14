"use client";
import dynamic from "next/dynamic";
import type { Place } from "@/lib/planning";
import { useTravel } from "./travel-data";

const TripMap = dynamic(() => import("./trip-map"), {
  ssr: false,
  loading: () => (
    <div
      className="skeleton map-skeleton"
      aria-label="Loading destination map"
    />
  ),
});
const empty: Place[] = [];
export function DestinationMap({
  latitude,
  longitude,
}: {
  latitude: number;
  longitude: number;
}) {
  const attractions = useTravel<Place[]>("attractions", latitude, longitude);
  return (
    <section className="panel stack">
      <h2>Destination map and attractions</h2>
      <TripMap
        latitude={latitude}
        longitude={longitude}
        places={attractions?.data ?? empty}
      />
      {!attractions ? (
        <p role="status">Loading OpenStreetMap listings…</p>
      ) : attractions.failed ? (
        <p>Nearby attractions are temporarily unavailable.</p>
      ) : attractions.data?.length ? (
        <ul>
          {attractions.data.slice(0, 12).map((place) => (
            <li key={place.title} className="list-row">
              {place.sourceUrl ? (
                <a
                  href={place.sourceUrl}
                  className="text-link"
                  target="_blank"
                  rel="noreferrer"
                >
                  {place.title}
                </a>
              ) : (
                <strong>{place.title}</strong>
              )}{" "}
              <span className="tag">{place.category}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p>No named attractions were returned for this area.</p>
      )}
    </section>
  );
}
