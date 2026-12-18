"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, MapPin } from "lucide-react";
import {
  cityArea,
  cityLocation,
  cityQuery,
  localCityMatches,
  localCountryMatches,
  matchCities,
  type SearchCity,
} from "@/lib/city-search";
import { travel } from "./travel-data";

export function CityAutocomplete({
  label,
  value,
  onChange,
  onSelect,
  name,
  placeholder,
  maxLength = 100,
  required = false,
  hideLabel = false,
  selectOnEnter = false,
  allowCountrySearch = false,
  selected = false,
  suggestionLabel,
  error,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onSelect: (city: SearchCity) => void;
  name?: string;
  placeholder?: string;
  maxLength?: number;
  required?: boolean;
  hideLabel?: boolean;
  selectOnEnter?: boolean;
  allowCountrySearch?: boolean;
  selected?: boolean;
  suggestionLabel?: string;
  error?: string;
}) {
  const id = useId();
  const listId = id + "-cities";
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState<number>();
  const [lookup, setLookup] = useState<{
    query: string;
    cities: SearchCity[];
    unavailable?: boolean;
  }>();
  const activeOption = useRef<HTMLLIElement>(null);
  const query = value.trim();
  const prefix = cityQuery(query).name;
  const isCountry = useMemo(
    () => allowCountrySearch && localCountryMatches(query).length > 0,
    [query, allowCountrySearch],
  );
  const searching = open && !selected;
  const liveQuery =
    searching && !isCountry && prefix.length >= 3 && query.length <= 100
      ? query
      : "";
  const result = lookup?.query === query ? lookup : undefined;
  const local = useMemo(
    () => (selected ? [] : localCityMatches(query)),
    [query, selected],
  );
  const options = selected
    ? []
    : matchCities(query, [...local, ...(result?.cities ?? [])]);
  const showList = searching && !isCountry && options.length > 0;
  const activeIndex = options.findIndex((city) => city.id === activeId);

  useEffect(() => {
    if (!liveQuery) return;
    const request = new AbortController();
    const timeout = window.setTimeout(async () => {
      try {
        const cities = await travel<SearchCity[]>(
          { type: "search", q: liveQuery },
          request.signal,
        );
        if (!request.signal.aborted) setLookup({ query: liveQuery, cities });
      } catch {
        if (!request.signal.aborted)
          setLookup({ query: liveQuery, cities: [], unavailable: true });
      }
    }, 240);
    return () => {
      window.clearTimeout(timeout);
      request.abort();
    };
  }, [liveQuery]);

  useEffect(() => {
    activeOption.current?.scrollIntoView({ block: "nearest" });
  }, [activeId]);

  function close() {
    setOpen(false);
    setActiveId(undefined);
  }

  function select(city: SearchCity) {
    close();
    onSelect(city);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing || selected) return;
    if (event.key === "Escape" && open) {
      event.preventDefault();
      close();
    }
    if (prefix && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      event.preventDefault();
      setOpen(true);
      if (!options.length) return;
      const last = options.length - 1;
      const index =
        event.key === "ArrowDown"
          ? Math.min(activeIndex + 1, last)
          : activeIndex < 0
            ? last
            : Math.max(activeIndex - 1, 0);
      setActiveId(options[index].id);
    }
    if (event.key === "Enter") {
      const city = showList
        ? (options[activeIndex] ?? (selectOnEnter ? options[0] : undefined))
        : undefined;
      if (city) {
        event.preventDefault();
        select(city);
      } else {
        close();
      }
    }
  }

  let message = "";
  if (searching && prefix && !isCountry) {
    if (result?.unavailable) {
      message = options.length
        ? "Live search is unavailable. Showing saved suggestions."
        : "Live search is unavailable. Try a larger city.";
    } else if (!options.length) {
      if (liveQuery && !result) message = "Searching cities…";
      else if (prefix.length < 3) message = "Type more of the city name.";
      else message = "No cities start with that name.";
    }
  }

  return (
    <div className="city-autocomplete">
      <label htmlFor={id} className={hideLabel ? "sr-only" : "field"}>
        {label}
      </label>
      <div className="city-input" data-selected={selected || undefined}>
        <input
          id={id}
          name={name}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={showList ? listId : undefined}
          aria-activedescendant={
            showList && activeIndex >= 0 ? listId + "-" + activeId : undefined
          }
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error ? id + "-error" : undefined}
          autoComplete="off"
          maxLength={maxLength}
          required={required}
          placeholder={placeholder}
          value={value}
          onFocus={() => {
            if (!selected) setOpen(true);
          }}
          onBlur={close}
          onChange={(event) => {
            setOpen(true);
            setActiveId(undefined);
            onChange(event.target.value);
          }}
          onKeyDown={onKeyDown}
        />
        {selected && (
          <Check size={18} aria-hidden="true" className="city-confirmed" />
        )}
      </div>
      {error && (
        <p id={id + "-error"} className="error city-search-error" role="alert">
          {error}
        </p>
      )}
      {(showList || message) && (
        <div className="city-suggestions">
          {showList && suggestionLabel && (
            <p className="city-suggestions-heading" aria-hidden="true">
              {suggestionLabel}
            </p>
          )}
          {showList && (
            <ul
              id={listId}
              role="listbox"
              aria-label={suggestionLabel ?? "City suggestions"}
            >
              {options.map((city) => {
                const active = city.id === activeId;
                return (
                  <li
                    key={city.id}
                    id={listId + "-" + city.id}
                    role="option"
                    aria-selected={active}
                    ref={active ? activeOption : undefined}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => select(city)}
                  >
                    <MapPin size={17} aria-hidden="true" />
                    <span>
                      <strong>{city.name}</strong>
                      <small>{cityArea(city)}</small>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
          {message && (
            <div className="city-search-status" role="status">
              {message}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function PublicCitySearch({
  initialValue = "",
  hero = false,
}: {
  initialValue?: string;
  hero?: boolean;
}) {
  const [value, setValue] = useState(initialValue);
  const [selected, setSelected] = useState(false);
  const router = useRouter();
  return (
    <CityAutocomplete
      name="q"
      label={hero ? "Search destinations" : "City or country"}
      hideLabel={hero}
      allowCountrySearch
      placeholder={hero ? "Where do you want to go?" : "e.g. Barcelona"}
      value={value}
      selected={selected}
      onChange={(query) => {
        setSelected(false);
        setValue(query);
      }}
      onSelect={(city) => {
        const { destination } = cityLocation(city);
        setSelected(true);
        setValue(destination);
        if (hero) {
          router.push(
            city.catalogId
              ? "/destinations/" + city.catalogId
              : "/destinations?" + new URLSearchParams({ q: destination }),
          );
        }
      }}
    />
  );
}
