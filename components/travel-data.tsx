"use client";
import { useEffect, useState } from "react";
import { CloudFog, CloudRain, CloudSnow, CloudSun, Sun } from "lucide-react";
import type { Place } from "@/lib/planning";
import type { Weather } from "@/lib/services";
import { tripDayLabel } from "@/lib/planning";
import { Form, type Action } from "./form";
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
function WeatherGlyph({ code }: { code: number | null }) {
  const props = { size: 20, className: "inline-weather-icon", "aria-hidden": true };
  if (code === 0) return <Sun {...props} />;
  if (code != null && code >= 71 && code <= 77) return <CloudSnow {...props} />;
  if (code != null && code >= 51) return <CloudRain {...props} />;
  if (code != null && code >= 45) return <CloudFog {...props} />;
  return <CloudSun {...props} />;
}
export function WeatherPanel({
  latitude,
  longitude,
  start,
  end,
  compact = false,
  action,
  checklist = [],
}: {
  latitude: number;
  longitude: number;
  start?: string;
  end?: string;
  compact?: boolean;
  action?: Action;
  checklist?: string[];
}) {
  const result = useTravel<Weather>("weather", latitude, longitude);
  const data = result?.data;
  const forecast = data?.daily.time
    .map((date, i) => ({ date, i }))
    .filter(({ date }) => (!start || date >= start) && (!end || date <= end));
  const outlook = new Set<string>();
  for (const { i } of forecast ?? []) {
    if ((data?.daily.precipitation_probability_max[i] ?? 0) >= 60)
      outlook.add("Pack an umbrella or rain jacket");
    if (
      data?.daily.temperature_2m_min[i] != null &&
      data.daily.temperature_2m_min[i]! <= 6
    )
      outlook.add("Pack a warm layer for forecast temperatures");
    if ((data?.daily.temperature_2m_max[i] ?? 0) >= 32)
      outlook.add("Pack sun protection and a refillable water bottle");
  }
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
            <WeatherGlyph code={data.current.weather_code} />{" "}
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
            Open-Meteo · {data.timezone} · Local time{" "}
            {data.current.time.replace("T", " ")}
          </small>
          {!compact &&
            (forecast?.length ? (
              <div className="forecast" aria-label="Available daily forecasts">
                {forecast.map(({ date, i }) => {
                  return (
                    <div key={date}>
                      <WeatherGlyph code={data.daily.weather_code[i]} />
                      <strong>
                        <time dateTime={date}>{tripDayLabel(date)}</time>
                      </strong>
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
                      <p>
                        Wind {data.daily.wind_speed_10m_max?.[i] ?? "—"} km/h
                      </p>
                      <p>Sunrise {data.daily.sunrise?.[i]?.slice(11) ?? "—"}</p>
                      <p>Sunset {data.daily.sunset?.[i]?.slice(11) ?? "—"}</p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p>
                {start && start > (data.daily.time.at(-1) ?? "")
                  ? "Forecasts appear as your dates enter the 16-day forecast window."
                  : "No provider forecast is available for these dates."}
              </p>
            ))}
          {action && outlook.size > 0 && (
            <details>
              <summary>Weather-based packing ideas</summary>
              <ul>
                {[...outlook].map((title) => (
                  <li className="list-row" key={title}>
                    <span>{title}</span>
                    {checklist.includes(title) ? (
                      <span>On checklist</span>
                    ) : (
                      <Form
                        action={action}
                        label="Add to checklist"
                        compact
                        className="inline"
                      >
                        <input type="hidden" name="operation" value="item" />
                        <input type="hidden" name="title" value={title} />
                        <input
                          type="hidden"
                          name="category"
                          value="Travel essentials"
                        />
                      </Form>
                    )}
                  </li>
                ))}
              </ul>
            </details>
          )}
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
              {place.sourceUrl ? (
                <a
                  className="text-link"
                  href={place.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  {place.title}
                </a>
              ) : (
                place.title
              )}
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
