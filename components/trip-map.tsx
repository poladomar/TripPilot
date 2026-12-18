"use client";
import { useEffect, useRef } from "react";
import {
  circleMarker,
  divIcon,
  latLngBounds,
  layerGroup,
  map,
  marker,
  polyline,
  tileLayer,
  type Map as LeafletMap,
} from "leaflet";
import type { Place } from "@/lib/planning";

const tiles =
  process.env.NEXT_PUBLIC_MAP_TILES ??
  "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const dayColors = ["#155949", "#4057a6", "#943960", "#8e550d", "#485f20"];
export type MapPlace = Place & { id?: string; sequence?: number; day?: number };
export default function TripMap({
  latitude,
  longitude,
  places,
  path,
  estimated,
  selected,
  onSelect,
}: {
  latitude: number;
  longitude: number;
  places: MapPlace[];
  path?: [number, number][];
  estimated?: boolean;
  selected?: string;
  onSelect?: (id: string) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const instance = useRef<LeafletMap | null>(null);
  const markers = useRef(new Map<string, ReturnType<typeof marker>>());
  useEffect(() => {
    if (!host.current) return;
    const view = map(host.current, { scrollWheelZoom: false }).setView(
      [latitude, longitude],
      13,
    );
    instance.current = view;
    tileLayer(tiles, {
      maxZoom: 19,
      attribution:
        '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> · <a href="https://www.openstreetmap.org/fixthemap">Report a map issue</a>',
    }).addTo(view);
    const observer = new ResizeObserver(() => view.invalidateSize());
    observer.observe(host.current);
    return () => {
      observer.disconnect();
      view.remove();
      instance.current = null;
    };
  }, [latitude, longitude]);

  useEffect(() => {
    const view = instance.current;
    if (!view) return;
    const layer = layerGroup().addTo(view);
    const names = markers.current;
    names.clear();
    if (path && path.length > 1)
      polyline(path, {
        color: "#2577a6",
        weight: 4,
        dashArray: estimated ? "7 8" : undefined,
      }).addTo(layer);
    const items: MapPlace[] = [
      {
        title: "Trip destination",
        category: "Destination",
        latitude,
        longitude,
      },
      ...places,
    ];
    for (const item of items) {
      const popup = document.createElement("div");
      const name = document.createElement("strong");
      name.textContent = item.title;
      const label = document.createElement("p");
      label.textContent = item.category;
      const external = document.createElement("a");
      external.href =
        "https://www.google.com/maps/search/?" +
        new URLSearchParams({
          api: "1",
          query: `${item.latitude},${item.longitude}`,
        });
      external.textContent = "Open in Google Maps";
      external.target = "_blank";
      external.rel = "noreferrer";
      popup.append(name, label, external);
      if (item.sequence != null) {
        const disc = document.createElement("span");
        disc.textContent = String(item.sequence);
        disc.style.backgroundColor =
          dayColors[(item.day ?? 0) % dayColors.length];
        const pin = marker([item.latitude, item.longitude], {
          title: item.title,
          alt: item.title,
          icon: divIcon({
            html: disc,
            className: "map-number-pin",
            iconSize: [27, 27],
            iconAnchor: [13, 13],
          }),
        })
          .addTo(layer)
          .bindPopup(popup);
        if (item.id) {
          names.set(item.id, pin);
          pin.on("click", () => onSelect?.(item.id!));
        }
      } else {
        const pin = circleMarker([item.latitude, item.longitude], {
          color: "#fff",
          weight: 2,
          fillColor:
            item.category === "Destination"
              ? "#ca7927"
              : item.category === "Accommodation"
                ? "#4057a6"
                : "#155949",
          fillOpacity: 1,
          radius: 8,
        })
          .addTo(layer)
          .bindPopup(popup);
        const node = pin.getElement();
        node?.setAttribute("tabindex", "0");
        node?.setAttribute("role", "button");
        node?.setAttribute("aria-label", item.title);
        node?.addEventListener("keydown", (event) => {
          if (["Enter", " "].includes((event as KeyboardEvent).key)) {
            event.preventDefault();
            pin.openPopup();
          }
        });
      }
    }
    if (places.length)
      view.fitBounds(
        latLngBounds(places.map((item) => [item.latitude, item.longitude])),
        { maxZoom: 15, padding: [28, 28] },
      );
    return () => {
      layer.remove();
      names.clear();
    };
  }, [latitude, longitude, places, path, estimated, onSelect]);

  useEffect(() => {
    for (const [id, pin] of markers.current)
      pin.getElement()?.classList.toggle("map-pin-selected", id === selected);
    if (selected) markers.current.get(selected)?.openPopup();
  }, [selected, places, path]);
  return (
    <div
      ref={host}
      className="map"
      role="region"
      aria-label="Interactive trip map"
    />
  );
}
