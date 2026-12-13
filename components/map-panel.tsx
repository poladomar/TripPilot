"use client";
import dynamic from "next/dynamic";
import { MapPinned } from "lucide-react";
import { useState, useMemo } from "react";
import type { Place } from "@/lib/planning";
import { Field, Form, type Action } from "./form";
import { useTravel } from "./travel-data";
const TripMap = dynamic(() => import("./trip-map"), {
  ssr: false,
  loading: () => (
    <div
      className="skeleton map-skeleton"
      role="status"
      aria-label="Loading map"
    />
  ),
});
export function MapPanel({
  latitude,
  longitude,
  days,
  saved,
  action,
}: {
  latitude: number;
  longitude: number;
  days: { date: string; places: Place[] }[];
  saved: (Place & { id: string })[];
  action: Action;
}) {
  const attractions = useTravel<Place[]>("attractions", latitude, longitude);
  const [date, setDate] = useState("");
  const [filter, setFilter] = useState("");
  const dayPlaces = date
    ? (days.find((day) => day.date === date)?.places ?? [])
    : [];
  const places = useMemo(
    () => [
      ...(attractions?.data ?? []),
      ...saved,
      ...(date ? (days.find((day) => day.date === date)?.places ?? []) : []),
    ],
    [attractions, saved, days, date],
  );
  const categories = [...new Set(places.map((item) => item.category))].sort();
  const filtered = useMemo(
    () => places.filter((place) => !filter || place.category === filter),
    [places, filter],
  );
  return (
    <section className="panel stack" id="trip-map">
      <h2 className="trip-section-title">
        <MapPinned size={22} aria-hidden="true" /> Trip map
      </h2>
      <div className="two">
        <Field label="Itinerary day">
          <select
            value={date}
            onChange={(event) => {
              setDate(event.target.value);
              setFilter("");
            }}
          >
            <option value="">All places</option>
            {days.map((day) => (
              <option key={day.date}>{day.date}</option>
            ))}
          </select>
        </Field>
        <Field label="Map category">
          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          >
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category}>{category}</option>
            ))}
          </select>
        </Field>
      </div>
      <TripMap latitude={latitude} longitude={longitude} places={filtered} />
      {attractions?.failed ? (
        <p>
          Nearby attractions are temporarily unavailable. Saved places and
          itinerary markers still work.
        </p>
      ) : (
        <p>Attraction listings from OpenStreetMap.</p>
      )}
      {date && dayPlaces.length === 0 && (
        <p>No mapped activities for this day.</p>
      )}
      <details>
        <summary>Places on this map ({filtered.length})</summary>
        <ul>
          {filtered.map((place, index) => (
            <li className="list-row" key={place.title + index}>
              <span>
                {place.title} · {place.category}
              </span>
              <Form
                action={action}
                label="Save place"
                compact
                className="inline"
              >
                <input type="hidden" name="operation" value="place" />
                <input type="hidden" name="title" value={place.title} />
                <input type="hidden" name="category" value={place.category} />
                <input type="hidden" name="latitude" value={place.latitude} />
                <input type="hidden" name="longitude" value={place.longitude} />
              </Form>
            </li>
          ))}
        </ul>
      </details>
      <details>
        <summary>Add accommodation or a saved place</summary>
        <Form action={action} label="Add place" reset>
          <input type="hidden" name="operation" value="place" />
          <Field label="Place name">
            <input name="title" required maxLength={120} />
          </Field>
          <Field label="Place category">
            <select name="category">
              <option>Accommodation</option>
              <option>Saved place</option>
              <option>Attraction</option>
            </select>
          </Field>
          <div className="two">
            <Field label="Place latitude">
              <input
                name="latitude"
                type="number"
                step="any"
                min="-90"
                max="90"
                required
              />
            </Field>
            <Field label="Place longitude">
              <input
                name="longitude"
                type="number"
                step="any"
                min="-180"
                max="180"
                required
              />
            </Field>
          </div>
        </Form>
      </details>
      {saved.length > 0 && (
        <details>
          <summary>Saved places ({saved.length})</summary>
          {saved.map((place) => (
            <div className="list-row" key={place.id}>
              {place.title}
              <Form
                action={action}
                label={"Remove " + place.title}
                compact
                className="inline"
              >
                <input type="hidden" name="operation" value="deletePlace" />
                <input type="hidden" name="id" value={place.id} />
              </Form>
            </div>
          ))}
        </details>
      )}
    </section>
  );
}
