"use client";
import { useEffect, useRef } from "react";
import { circleMarker, latLngBounds, map, tileLayer } from "leaflet";
import type { Place } from "@/lib/planning";
const tiles =
  process.env.NEXT_PUBLIC_MAP_TILES ??
  "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export default function TripMap({
  latitude,
  longitude,
  places,
}: {
  latitude: number;
  longitude: number;
  places: Place[];
}) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!host.current) return;
    const instance = map(host.current, { scrollWheelZoom: false }).setView(
      [latitude, longitude],
      13,
    );
    tileLayer(tiles, {
      maxZoom: 19,
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> · <a href="https://www.openstreetmap.org/fixthemap">Report a map issue</a>',
    }).addTo(instance);
    const items = [
      {
        latitude,
        longitude,
        title: "Trip destination",
        category: "Destination",
      },
      ...places,
    ];
    items.forEach((item) => {
      const title = document.createElement("span");
      title.textContent = item.title + " · " + item.category;
      const marker = circleMarker([item.latitude, item.longitude], {
        color: "#fff",
        weight: 2,
        fillColor: item.category === "Destination" ? "#ca7927" : "#155949",
        fillOpacity: 1,
        radius: 8,
      })
        .addTo(instance)
        .bindPopup(title);
      const element = marker.getElement();
      if (element) {
        element.setAttribute("tabindex", "0");
        element.setAttribute("role", "button");
        element.setAttribute("aria-label", item.title);
        element.addEventListener("keydown", (event) => {
          if (
            (event as KeyboardEvent).key === "Enter" ||
            (event as KeyboardEvent).key === " "
          ) {
            event.preventDefault();
            marker.openPopup();
          }
        });
      }
    });
    if (places.length)
      instance.fitBounds(
        latLngBounds(items.map((item) => [item.latitude, item.longitude])),
        { maxZoom: 14, padding: [25, 25] },
      );
    const resize = new ResizeObserver(() => instance.invalidateSize());
    resize.observe(host.current);
    return () => {
      resize.disconnect();
      instance.remove();
    };
  }, [latitude, longitude, places]);
  return (
    <div
      ref={host}
      className="map"
      role="region"
      aria-label="Interactive trip map"
    />
  );
}
