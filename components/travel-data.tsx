"use client";
import { useEffect, useState } from "react";
import { CloudSun } from "lucide-react";
import type { Place } from "@/lib/planning";
type Weather = {
  current: {
    temperature_2m: number | null;
    weather_code: number | null;
    wind_speed_10m: number | null;
    time: string;
  };
  daily: {
    time: string[];
    temperature_2m_max: (number | null)[];
    temperature_2m_min: (number | null)[];
    precipitation_probability_max: (number | null)[];
    weather_code: (number | null)[];
  };
};
export async function travel<T>(
  params: Record<string, string>,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch("/api/travel?" + new URLSearchParams(params), {
    signal,
  });
  if (!response.ok) throw new Error("Travel data unavailable");
  return response.json();
}
export function useTravel<T>(
  type: string,
  latitude: number,
  longitude: number,
) {
  const key = type + ":" + latitude + ":" + longitude;
  const [result, setResult] = useState<{
    key: string;
    data?: T;
    failed?: boolean;
  }>();
  useEffect(() => {
    const controller = new AbortController();
    travel<T>(
      { type, latitude: String(latitude), longitude: String(longitude) },
      controller.signal,
    )
      .then((data) => setResult({ key, data }))
      .catch(() => {
        if (!controller.signal.aborted) setResult({ key, failed: true });
      });
    return () => controller.abort();
  }, [key, type, latitude, longitude]);
  return result?.key === key ? result : undefined;
}
const condition = (code: number | null) =>
  code === null
    ? "Unavailable"
    : code === 0
      ? "Clear"
      : code <= 3
        ? "Cloudy"
        : code <= 48
          ? "Fog"
          : code <= 57
            ? "Drizzle"
            : code <= 67
              ? "Rain"
              : code <= 77
                ? "Snow"
                : code <= 82
                  ? "Showers"
                  : code <= 86
                    ? "Snow showers"
                    : "Thunderstorms";
export function WeatherPanel({
  latitude,
  longitude,
  start,
  end,
  compact = false,
}: {
  latitude: number;
  longitude: number;
  start?: string;
  end?: string;
  compact?: boolean;
}) {
  const result = useTravel<Weather>("weather", latitude, longitude);
  const data = result?.data;
  const forecast = data?.daily.time
    .map((date, i) => ({ date, i }))
    .filter(({ date }) => (!start || date >= start) && (!end || date <= end));
  return (
    <section className="panel stack tight">
      <h2 className="row">
        <CloudSun size={23} /> Weather
      </h2>
      {!result ? (
        <div className="skeleton" role="status" aria-label="Loading weather" />
      ) : !data ? (
        <p>Weather is temporarily unavailable.</p>
      ) : (
        <>
          <p>
            <strong>
              {data.current.temperature_2m === null
                ? "—"
                : data.current.temperature_2m + " °C"}
            </strong>{" "}
            · {condition(data.current.weather_code)} · Wind{" "}
            {data.current.wind_speed_10m === null
              ? "—"
              : data.current.wind_speed_10m + " km/h"}
          </p>
          <small>
            Open-Meteo · Local time {data.current.time.replace("T", " ")}
          </small>
          {!compact &&
            (forecast?.length ? (
              <div className="forecast" aria-label="Available daily forecasts">
                {forecast.map(({ date, i }) => (
                  <div key={date}>
                    <strong>{date.slice(5)}</strong>
                    <p>{condition(data.daily.weather_code[i])}</p>
                    <p>
                      {data.daily.temperature_2m_min[i] ?? "—"} /{" "}
                      {data.daily.temperature_2m_max[i] ?? "—"} °C
                    </p>
                    <p>
                      Rain{" "}
                      {data.daily.precipitation_probability_max[i] === null
                        ? "—"
                        : data.daily.precipitation_probability_max[i] + "%"}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p>No forecast is available for these trip dates yet.</p>
            ))}
        </>
      )}
    </section>
  );
}
export function AttractionList({
  latitude,
  longitude,
}: {
  latitude: number;
  longitude: number;
}) {
  const result = useTravel<Place[]>("attractions", latitude, longitude);
  return (
    <section className="panel stack tight">
      <h2>Nearby attractions</h2>
      <p>OpenStreetMap listings</p>
      {!result ? (
        <div
          className="skeleton"
          role="status"
          aria-label="Loading attractions"
        />
      ) : result.failed ? (
        <p>Attractions are temporarily unavailable.</p>
      ) : result.data?.length ? (
        <ul>
          {result.data.slice(0, 12).map((place) => (
            <li className="list-row" key={place.title}>
              {place.title}
              <span className="tag">{place.category}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p>No listings were returned for this area.</p>
      )}
    </section>
  );
}
