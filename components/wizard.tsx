"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  Check,
  MapPin,
  SlidersHorizontal,
} from "lucide-react";
import type { Trip } from "@prisma/client";
import catalog from "@/lib/catalog.json";
import {
  currencies,
  dates,
  interests,
  localCalendarDate,
  major,
  minor,
  styles,
  tripDateIssue,
} from "@/lib/planning";
import {
  cityLocation,
  changedDestination,
  curatedCities,
  type SearchCity,
  type TripLocation,
} from "@/lib/city-search";
import { CityAutocomplete } from "./city-autocomplete";
import { Form, Field, Select, type Action } from "./form";
import { TripDates, type DateRange } from "./trip-dates";
import { TripEditReview, type EditDay } from "./trip-edit-review";
import { paces } from "@/lib/schedule";
import { TripOverview, TripPreview } from "./trip-preview";

const steps = [
  { label: "Destination", title: "Where are you going?", icon: MapPin },
  {
    label: "Dates & budget",
    title: "When are you traveling?",
    icon: CalendarDays,
  },
  { label: "Preferences", title: "Make it your trip", icon: SlidersHorizontal },
] as const;
const emptyRange = { startDate: "", endDate: "" };

export function Wizard({
  action,
  trip,
  initial,
  currency: preferredCurrency,
  editDays = [],
}: {
  action: Action;
  trip?: Trip;
  initial?: TripLocation;
  currency?: string;
  editDays?: EditDay[];
}) {
  const preset = trip ?? initial;
  const heading = useRef<HTMLHeadingElement>(null);
  const manualInput = useRef<HTMLInputElement>(null);
  const focusHeading = useRef(false);
  const [step, setStep] = useState(0);
  const [search, setSearch] = useState(preset?.destination ?? "");
  const [location, setLocation] = useState<TripLocation | undefined>(preset);
  const [destinationMissing, setDestinationMissing] = useState(false);
  const [manual, setManual] = useState(false);
  const [manualName, setManualName] = useState("");
  const [manualLat, setManualLat] = useState("");
  const [manualLon, setManualLon] = useState("");
  const [departure, setDeparture] = useState(trip?.departure ?? "");
  const [departureSelected, setDepartureSelected] = useState(
    Boolean(trip?.departure),
  );
  const [range, setRange] = useState<DateRange | null>(
    trip ? { startDate: trip.startDate, endDate: trip.endDate } : null,
  );
  const [travelers, setTravelers] = useState(String(trip?.travelers ?? 1));
  const [budget, setBudget] = useState(
    String(trip ? major(trip.budget, trip.currency) : 500),
  );
  const [currency, setCurrency] = useState(
    trip?.currency ?? preferredCurrency ?? currencies[0],
  );
  const [style, setStyle] = useState(trip?.style ?? styles[0]);
  const [transportation, setTransportation] = useState(
    trip?.transportation ?? "Public transit",
  );
  const [selectedInterests, setSelectedInterests] = useState(
    trip?.interests.split(",") ?? [],
  );
  const destination = manual
    ? manualName.trim()
    : (location?.destination ?? "");
  const selectedDates = dates(range?.startDate ?? "", range?.endDate ?? "");
  const newLocation = manual
    ? { destination, latitude: Number(manualLat), longitude: Number(manualLon) }
    : location;
  const draft = {
    destination,
    ...(range ?? emptyRange),
    budget: minor(Number(budget), currency),
    travelers: Number(travelers),
    currency,
    style,
    transportation,
    interests: interests
      .filter((interest) => selectedInterests.includes(interest))
      .join(","),
  };

  useEffect(() => {
    if (focusHeading.current) {
      focusHeading.current = false;
      heading.current?.focus();
    }
  }, [step]);

  useEffect(() => {
    if (manual) manualInput.current?.focus();
  }, [manual]);

  function chooseCity(city: SearchCity) {
    const selected = cityLocation(city);
    setLocation(selected);
    setSearch(selected.destination);
    setDestinationMissing(false);
  }

  function goToStep(index: number) {
    focusHeading.current = true;
    setStep(index);
  }

  function beforeSubmit(form: HTMLFormElement) {
    if (step === 0 && !location && !manual) {
      setDestinationMissing(true);
      form.querySelector<HTMLInputElement>("[role=combobox]")?.focus();
      return false;
    }
    const fields = form.querySelectorAll<HTMLInputElement | HTMLSelectElement>(
      ".planner-step:not([hidden]) input, .planner-step:not([hidden]) select",
    );
    if ([...fields].some((field) => !field.reportValidity())) return false;
    if (step === 1 && tripDateIssue(draft.startDate, draft.endDate))
      return false;
    if (step === 2) return true;
    if (step === 0 && !range) {
      const today = localCalendarDate();
      setRange({ startDate: today, endDate: today });
    }
    goToStep(step + 1);
    return false;
  }

  return (
    <div className="planner-layout">
      <div className="panel planner-card">
        <ol className="planner-progress" aria-label="Trip planning steps">
          {steps.map(({ label, icon: Icon }, index) => (
            <li
              key={label}
              aria-current={index === step ? "step" : undefined}
              data-completed={index < step || undefined}
            >
              <span className="planner-step-icon">
                {index < step ? (
                  <Check size={18} aria-hidden="true" />
                ) : (
                  <Icon size={18} aria-hidden="true" />
                )}
              </span>
              {label}
            </li>
          ))}
        </ol>
        <Form
          action={action}
          className="form planner-form"
          label={step < 2 ? "Continue" : trip ? "Save trip" : "Create trip"}
          beforeSubmit={beforeSubmit}
          secondaryAction={
            step > 0 ? (
              <button
                type="button"
                className="button outline"
                onClick={() => goToStep(step - 1)}
              >
                <ArrowLeft size={17} aria-hidden="true" /> Back
              </button>
            ) : (
              <button
                type="button"
                className="text-link planner-manual-button"
                onClick={() => {
                  if (!manual) {
                    setManualName(location?.destination ?? search);
                    setManualLat(location ? String(location.latitude) : "");
                    setManualLon(location ? String(location.longitude) : "");
                  }
                  setManual(!manual);
                  setDestinationMissing(false);
                }}
              >
                {manual ? "Use city search" : "Enter coordinates"}
              </button>
            )
          }
        >
          <h2 className="planner-step-heading" ref={heading} tabIndex={-1}>
            {steps[step].title}
          </h2>
          <fieldset className="planner-step" hidden={step !== 0}>
            <legend className="sr-only">Destination</legend>
            {manual ? (
              <>
                <Field label="Destination">
                  <input
                    ref={manualInput}
                    name="destination"
                    value={manualName}
                    onChange={(event) => setManualName(event.target.value)}
                    required
                    maxLength={120}
                  />
                </Field>
                <div className="two">
                  <Field label="Latitude">
                    <input
                      type="number"
                      step="any"
                      min="-90"
                      max="90"
                      name="latitude"
                      value={manualLat}
                      onChange={(event) => setManualLat(event.target.value)}
                      required
                    />
                  </Field>
                  <Field label="Longitude">
                    <input
                      type="number"
                      step="any"
                      min="-180"
                      max="180"
                      name="longitude"
                      value={manualLon}
                      onChange={(event) => setManualLon(event.target.value)}
                      required
                    />
                  </Field>
                </div>
              </>
            ) : (
              <>
                <CityAutocomplete
                  label="Find a city"
                  placeholder="e.g. Lisbon or Kyoto"
                  value={search}
                  selected={Boolean(location)}
                  error={
                    destinationMissing
                      ? "Choose a city from the suggestions or enter coordinates."
                      : undefined
                  }
                  onChange={(value) => {
                    setSearch(value);
                    setLocation(undefined);
                    setDestinationMissing(false);
                  }}
                  onSelect={chooseCity}
                  selectOnEnter
                />
                <input type="hidden" name="destination" value={destination} />
                <input
                  type="hidden"
                  name="latitude"
                  value={location?.latitude ?? ""}
                />
                <input
                  type="hidden"
                  name="longitude"
                  value={location?.longitude ?? ""}
                />
              </>
            )}
            <div className="planner-departure">
              <CityAutocomplete
                label="Departure location"
                suggestionLabel="Departure cities"
                name="departure"
                value={departure}
                selected={departureSelected}
                placeholder="e.g. Riga, Latvia"
                maxLength={120}
                required
                onChange={(value) => {
                  setDeparture(value);
                  setDepartureSelected(false);
                }}
                onSelect={(city) => {
                  setDeparture(cityLocation(city).destination);
                  setDepartureSelected(true);
                }}
              />
            </div>
            {!manual && !location && !search.trim() && (
              <div className="planner-quick-picks">
                <h3>Popular destinations</h3>
                <ul>
                  {curatedCities.slice(0, 4).map((city) => {
                    const photo = catalog.find(
                      ({ id }) => id === city.catalogId,
                    )?.image;
                    return (
                      <li key={city.id}>
                        <button
                          type="button"
                          className="planner-destination"
                          onClick={() => chooseCity(city)}
                        >
                          <span className="planner-destination-photo">
                            {photo && (
                              <Image
                                src={photo}
                                alt=""
                                fill
                                sizes="(max-width: 460px) 42vw, 155px"
                              />
                            )}
                          </span>
                          <span className="planner-destination-name">
                            {city.name}{" "}
                            <ArrowUpRight size={14} aria-hidden="true" />
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </fieldset>
          <fieldset className="planner-step" hidden={step !== 1}>
            <legend className="sr-only">Dates and budget</legend>
            <TripDates range={range ?? emptyRange} onChange={setRange} />
            <div className="planner-cost-fields">
              <Field label="Travelers">
                <input
                  name="travelers"
                  type="number"
                  min="1"
                  max="50"
                  value={travelers}
                  onChange={(event) => setTravelers(event.target.value)}
                  required
                />
              </Field>
              <Field
                label={
                  trip && trip.currency !== currency
                    ? `Total budget in ${trip.currency}`
                    : "Total budget"
                }
              >
                <input
                  name="budget"
                  type="number"
                  min="0"
                  max="10000000"
                  step="0.01"
                  value={budget}
                  onChange={(event) => setBudget(event.target.value)}
                  required
                />
              </Field>
              <Field label="Currency">
                <Select
                  name="currency"
                  options={currencies}
                  value={currency}
                  onChange={(event) => setCurrency(event.target.value)}
                />
              </Field>
            </div>
          </fieldset>
          <fieldset className="planner-step" hidden={step !== 2}>
            <legend className="sr-only">Preferences</legend>
            <div className="planner-preferences">
              <Field label="Daily pace">
                <Select
                  name="pace"
                  options={paces}
                  value={trip?.pace ?? "Balanced"}
                />
              </Field>
              <Field label="Travel style">
                <Select
                  name="style"
                  options={styles}
                  value={style}
                  onChange={(event) => setStyle(event.target.value)}
                />
              </Field>
              <Field label="Accommodation">
                <Select
                  name="accommodation"
                  options={[
                    "Hotel",
                    "Apartment",
                    "Hostel",
                    "Resort",
                    "Camping",
                    "Other",
                  ]}
                  value={trip?.accommodation}
                />
              </Field>
              <Field label="Transportation">
                <Select
                  name="transportation"
                  options={[
                    "Public transit",
                    "Walking",
                    "Car rental",
                    "Cycling",
                    "Taxi",
                    "Mixed",
                  ]}
                  value={transportation}
                  onChange={(event) => setTransportation(event.target.value)}
                />
              </Field>
            </div>
            <fieldset>
              <legend className="planner-interests-title">
                Personal interests
              </legend>
              <div className="checks planner-interests">
                {interests.map((interest) => (
                  <label key={interest}>
                    <input
                      type="checkbox"
                      name="interests"
                      value={interest}
                      checked={selectedInterests.includes(interest)}
                      onChange={(event) => {
                        const { checked } = event.target;
                        setSelectedInterests((current) =>
                          checked
                            ? [...current, interest]
                            : current.filter((value) => value !== interest),
                        );
                      }}
                    />
                    {interest}
                  </label>
                ))}
              </div>
            </fieldset>
            {!trip && step === 2 && <TripPreview draft={draft} />}
            {trip && step === 2 && (
              <>
                <input
                  type="hidden"
                  name="editRevision"
                  value={trip.revision}
                />
                <TripEditReview
                  id={trip.id}
                  originalCurrency={trip.currency}
                  currency={currency}
                  budget={budget}
                  destinationChanged={
                    !!newLocation && changedDestination(trip, newLocation)
                  }
                  removed={editDays.filter(
                    (day) => !selectedDates.includes(day.date),
                  )}
                  dates={selectedDates}
                />
              </>
            )}
          </fieldset>
        </Form>
      </div>
      <TripOverview
        destination={destination}
        departure={departure.trim()}
        range={range}
        travelers={travelers}
        budget={budget}
        currency={currency}
      />
    </div>
  );
}
