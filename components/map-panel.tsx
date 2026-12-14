"use client";
import dynamic from "next/dynamic";
import { MapPinned, Maximize, Minimize } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { Place } from "@/lib/planning";
import {
  optimizeStops,
  routeModes,
  type RouteMode,
  type Stop,
} from "@/lib/routing";
import type { RoadRoute } from "@/lib/road-routes";
import type { MapPlace } from "./trip-map";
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
type ItineraryPlace = MapPlace & {
  id: string;
  locked: boolean;
  fixedTime: boolean;
};
type MapDay = {
  id: string;
  date: string;
  places: ItineraryPlace[];
  stops: Stop[];
};
const km = (distance: number) => `${distance.toFixed(2)} km`;
const minutes = (time: number) => `${Math.round(time)} min`;

export function MapPanel({
  tripId,
  revision,
  latitude,
  longitude,
  days,
  saved,
  action,
}: {
  tripId: string;
  revision: number;
  latitude: number;
  longitude: number;
  days: MapDay[];
  saved: (Place & { id: string })[];
  action: Action;
}) {
  const attractions = useTravel<Place[]>("attractions", latitude, longitude);
  const [dayId, setDay] = useState("");
  const [filter, setFilter] = useState("");
  const [mode, setMode] = useState<RouteMode>("Walking");
  const [selected, setSelected] = useState<string>();
  const [full, setFull] = useState(false);
  const [showOptimization, setShowOptimization] = useState(false);
  const [road, setRoad] = useState<{ key: string; route: RoadRoute | null }>();
  const day = days.find((item) => item.id === dayId);
  const key = day ? `${day.date}:${mode}:${revision}` : "";
  const roadRoute = road?.key === key ? road?.route : null;
  const dayPlaces = useMemo(() => day?.places ?? [], [day]);
  useEffect(() => {
    function show(event: Event) {
      const { id, date } = (event as CustomEvent<{ id: string; date: string }>)
        .detail;
      setDay(days.find((item) => item.date === date)?.id ?? "");
      setSelected(id);
      setFilter("");
    }
    window.addEventListener("trippilot:map", show);
    return () => window.removeEventListener("trippilot:map", show);
  }, [days]);
  useEffect(() => {
    if (!day || dayPlaces.length < 2) return;
    const controller = new AbortController();
    fetch(
      `/api/trips/${tripId}/route?` +
        new URLSearchParams({ date: day.date, mode }),
      { signal: controller.signal },
    )
      .then(async (response) =>
        response.ok
          ? ((await response.json()).route as RoadRoute | null)
          : null,
      )
      .then((route) => {
        if (!controller.signal.aborted) setRoad({ key, route });
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [day, dayPlaces.length, key, mode, tripId]);
  const places = useMemo(
    () => [
      ...(attractions?.data ?? []),
      ...saved,
      ...(day ? dayPlaces : days.flatMap((item) => item.places)),
    ],
    [attractions, saved, day, dayPlaces, days],
  );
  const categories = [...new Set(places.map((item) => item.category))].sort();
  const filtered = useMemo(
    () => places.filter((place) => !filter || place.category === filter),
    [places, filter],
  );
  const optimization = useMemo(
    () => optimizeStops(day?.stops ?? [], mode),
    [day, mode],
  );
  const straight = useMemo(
    () =>
      dayPlaces.map(({ latitude, longitude }): [number, number] => [
        latitude,
        longitude,
      ]),
    [dayPlaces],
  );
  const route = roadRoute ?? optimization.current;
  const mapsLink =
    dayPlaces.length >= 2
      ? "https://www.google.com/maps/dir/?" +
        new URLSearchParams({
          api: "1",
          origin: `${straight[0][0]},${straight[0][1]}`,
          destination: `${straight.at(-1)![0]},${straight.at(-1)![1]}`,
          travelmode: mode.toLowerCase(),
          waypoints: straight
            .slice(1, -1)
            .slice(0, 9)
            .map((point) => point.join(","))
            .join("|"),
        })
      : null;
  return (
    <section className="panel stack" id="trip-map">
      <div className="trip-section-heading">
        <h2 className="trip-section-title">
          <MapPinned size={22} aria-hidden="true" /> Trip map
        </h2>
        <button
          className="button outline small"
          type="button"
          aria-pressed={full}
          onClick={() => setFull(!full)}
        >
          {full ? <Minimize size={17} /> : <Maximize size={17} />}{" "}
          {full ? "Close full-screen map" : "Full-screen map"}
        </button>
      </div>
      <div className="two">
        <Field label="Itinerary day">
          <select
            value={dayId}
            onChange={(event) => {
              setDay(event.target.value);
              setFilter("");
              setSelected(undefined);
              setShowOptimization(false);
            }}
          >
            <option value="">All places</option>
            {days.map((item) => (
              <option value={item.id} key={item.id}>
                {item.date}
              </option>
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
      <div
        className={full ? "map-full" : undefined}
        onKeyDown={(event) => {
          if (event.key === "Escape") setFull(false);
        }}
      >
        {full && (
          <button
            className="button outline"
            type="button"
            onClick={() => setFull(false)}
          >
            <Minimize size={17} aria-hidden="true" /> Close full-screen map
          </button>
        )}
        <TripMap
          latitude={latitude}
          longitude={longitude}
          places={filtered}
          path={roadRoute?.path ?? straight}
          estimated={!roadRoute}
          selected={selected}
          onSelect={setSelected}
        />
      </div>
      {attractions?.failed ? (
        <p>
          Nearby attractions are temporarily unavailable. Saved places and
          itinerary markers still work.
        </p>
      ) : (
        <p>Attraction listings from OpenStreetMap.</p>
      )}
      {!!day && dayPlaces.length === 0 && (
        <p>No mapped activities for this day.</p>
      )}
      {day && dayPlaces.length >= 2 && (
        <div className="stack tight route-summary">
          <Field label="Route travel mode">
            <select
              value={mode}
              onChange={(event) => {
                setMode(event.target.value as RouteMode);
                setShowOptimization(false);
              }}
            >
              {routeModes.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </Field>
          <p>
            <strong>
              {km(route.km)} · {minutes(route.minutes)}
            </strong>{" "}
            {roadRoute
              ? "OSRM road or path route"
              : "Approximate straight-line distance and travel time"}
          </p>
          <details>
            <summary>Travel between stops</summary>
            <ol>
              {route.legs.map((leg, index) => (
                <li key={index}>
                  {dayPlaces[index].title} → {dayPlaces[index + 1].title} ·{" "}
                  {km(leg.km)} · {minutes(leg.minutes)}
                </li>
              ))}
            </ol>
          </details>
          <div className="row">
            {mapsLink && (
              <a
                className="text-link"
                href={mapsLink}
                target="_blank"
                rel="noreferrer"
              >
                Directions in Google Maps
              </a>
            )}
            <a
              className="text-link"
              href={
                "https://maps.apple.com/?" +
                new URLSearchParams({
                  daddr: straight.at(-1)!.join(","),
                  dirflg: mode === "Walking" ? "w" : "d",
                })
              }
              target="_blank"
              rel="noreferrer"
            >
              Last stop in Apple Maps
            </a>
            <button
              className="button outline small"
              type="button"
              aria-expanded={showOptimization}
              onClick={() => setShowOptimization(!showOptimization)}
            >
              Optimize route
            </button>
          </div>
          {showOptimization && (
            <div className="panel stack tight">
              <h3>Proposed route order</h3>
              <p>
                Straight-line estimate {km(optimization.current.km)} →{" "}
                {km(optimization.optimized.km)} · Potential saving{" "}
                {minutes(
                  optimization.current.minutes - optimization.optimized.minutes,
                )}
              </p>
              <ol className="route-order">
                {optimization.order.map((item) => (
                  <li key={item.id}>
                    {item.title}
                    {item.locked || item.fixedTime ? " · Fixed" : ""}
                  </li>
                ))}
              </ol>
              {optimization.current.km - optimization.optimized.km > 0.00001 ? (
                <Form action={action} label="Apply optimized route" compact>
                  <input type="hidden" name="operation" value="optimizeRoute" />
                  <input type="hidden" name="id" value={day.id} />
                  <input type="hidden" name="mode" value={mode} />
                  <input type="hidden" name="revision" value={revision} />
                </Form>
              ) : (
                <p>
                  The current order is already the shortest option found within
                  the fixed stops.
                </p>
              )}
            </div>
          )}
        </div>
      )}
      <details>
        <summary>Places on this map ({filtered.length})</summary>
        <ul>
          {filtered.map((place, index) => (
            <li className="list-row" key={place.title + index}>
              <span>
                {place.title} · {place.category}
              </span>
              {!("id" in place) && (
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
                  <input
                    type="hidden"
                    name="longitude"
                    value={place.longitude}
                  />
                </Form>
              )}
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
