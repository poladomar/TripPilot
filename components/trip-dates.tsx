"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, X } from "lucide-react";
import {
  dates,
  lastTripDate,
  localCalendarDate,
  MAX_TRIP_DAYS,
  tripDateIssue,
  tripRangeLabel,
} from "@/lib/planning";
import { Field } from "./form";

export type DateRange = { startDate: string; endDate: string };

const firstDate = "0001-01-01";
const lastDate = "9999-12-31";
const monthLabel = new Intl.DateTimeFormat("en", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const fullDate = new Intl.DateTimeFormat("en", {
  dateStyle: "full",
  timeZone: "UTC",
});
const weekdays = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

function utcDate(value: string) {
  return new Date(value + "T00:00:00Z");
}

function dateValue(date: Date) {
  const year = date.getUTCFullYear();
  if (year < 1) return firstDate;
  if (year > 9999) return lastDate;
  return date.toISOString().slice(0, 10);
}

function monthLength(value: string) {
  const date = utcDate(value.slice(0, 7) + "-01");
  date.setUTCMonth(date.getUTCMonth() + 1, 0);
  return date.getUTCDate();
}

function moveMonth(value: string, offset: number) {
  const date = utcDate(value);
  const day = date.getUTCDate();
  date.setUTCMonth(date.getUTCMonth() + offset, 1);
  date.setUTCDate(Math.min(day, monthLength(dateValue(date))));
  return dateValue(date);
}

function TripCalendar({
  range,
  onApply,
  onClose,
}: {
  range: DateRange;
  onApply: (range: DateRange) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const dayRef = useRef<HTMLButtonElement>(null);
  const focusDay = useRef(false);
  const titleId = useId();
  const hintId = useId();
  const [today] = useState(localCalendarDate);
  const [draft, setDraft] = useState(range);
  const [active, setActive] = useState(
    lastTripDate(range.startDate) ? range.startDate : today,
  );
  const [choosingEnd, setChoosingEnd] = useState(false);
  const month = active.slice(0, 7);
  const firstDay = utcDate(month + "-01");
  const offset = (firstDay.getUTCDay() + 6) % 7;
  const min = choosingEnd ? draft.startDate : firstDate;
  const max = choosingEnd
    ? (lastTripDate(draft.startDate) ?? lastDate)
    : lastDate;
  const valid = !tripDateIssue(draft.startDate, draft.endDate);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
      dayRef.current?.focus();
    }
  }, []);

  useEffect(() => {
    if (focusDay.current) {
      focusDay.current = false;
      dayRef.current?.focus();
    }
  }, [active]);

  function navigate(value: string, focus = false) {
    const next = value < min ? min : value > max ? max : value;
    if (next === active) return;
    focusDay.current = focus;
    setActive(next);
  }

  function onDayKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const date = utcDate(active);
    const weekday = (date.getUTCDay() + 6) % 7;
    const daysByKey: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
      Home: -weekday,
      End: 6 - weekday,
    };
    if (Object.hasOwn(daysByKey, event.key)) {
      event.preventDefault();
      date.setUTCDate(date.getUTCDate() + daysByKey[event.key]);
      navigate(dateValue(date), true);
    } else if (event.key === "PageUp" || event.key === "PageDown") {
      event.preventDefault();
      const direction = event.key === "PageUp" ? -1 : 1;
      navigate(moveMonth(active, direction * (event.shiftKey ? 12 : 1)), true);
    }
  }

  function select(value: string) {
    setActive(value);
    setDraft(
      choosingEnd
        ? { ...draft, endDate: value }
        : { startDate: value, endDate: "" },
    );
    setChoosingEnd(!choosingEnd);
  }

  return (
    <dialog
      ref={ref}
      className="trip-calendar"
      aria-labelledby={titleId}
      aria-describedby={hintId}
      onClose={onClose}
    >
      <header className="calendar-header">
        <h2 id={titleId}>Choose trip dates</h2>
        <button
          className="icon-button"
          type="button"
          aria-label="Close calendar"
          onClick={() => ref.current?.close()}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </header>
      <p id={hintId} aria-live="polite">
        {choosingEnd
          ? `Choose an end date within ${MAX_TRIP_DAYS} days.`
          : "Choose a start date, then an end date."}
      </p>
      <div className="calendar-month">
        <button
          className="icon-button"
          type="button"
          aria-label="Previous month"
          disabled={month === min.slice(0, 7)}
          onClick={() => navigate(moveMonth(active, -1))}
        >
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <strong aria-live="polite">{monthLabel.format(firstDay)}</strong>
        <button
          className="icon-button"
          type="button"
          aria-label="Next month"
          disabled={month === max.slice(0, 7)}
          onClick={() => navigate(moveMonth(active, 1))}
        >
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="calendar-grid" role="group" aria-label="Calendar days">
        {weekdays.map((day) => (
          <span key={day} aria-hidden="true">
            {day}
          </span>
        ))}
        {Array.from({ length: offset }, (_, i) => (
          <span key={`empty-${i}`} aria-hidden="true" />
        ))}
        {Array.from({ length: monthLength(month) }, (_, i) => {
          const value = month + "-" + String(i + 1).padStart(2, "0");
          const endpoint = value === draft.startDate || value === draft.endDate;
          const inRange =
            valid && value >= draft.startDate && value <= draft.endDate;
          return (
            <button
              key={value}
              type="button"
              ref={value === active ? dayRef : undefined}
              tabIndex={value === active ? 0 : -1}
              disabled={value < min || value > max}
              aria-label={fullDate.format(utcDate(value))}
              aria-pressed={endpoint || inRange}
              aria-current={value === today ? "date" : undefined}
              data-endpoint={endpoint || undefined}
              onClick={() => select(value)}
              onKeyDown={onDayKeyDown}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
      <footer className="calendar-footer">
        {choosingEnd ? (
          <button
            type="button"
            className="button outline small"
            onClick={() => setChoosingEnd(false)}
          >
            Change start date
          </button>
        ) : (
          <span aria-live="polite">
            {valid && tripRangeLabel(draft.startDate, draft.endDate)}
          </span>
        )}
        <button
          type="button"
          className="button primary"
          disabled={!valid}
          onClick={() => {
            onApply(draft);
            ref.current?.close();
          }}
        >
          Apply dates
        </button>
      </footer>
    </dialog>
  );
}

export function TripDates({
  range,
  onChange,
}: {
  range: DateRange;
  onChange: (range: DateRange) => void;
}) {
  const { startDate, endDate } = range;
  const hintId = useId();
  const [showCalendar, setShowCalendar] = useState(false);
  const issue = startDate && endDate ? tripDateIssue(startDate, endDate) : null;
  const duration = dates(startDate, endDate).length;

  return (
    <div className="trip-dates stack tight">
      <div className="trip-dates-heading">
        <h3>Travel dates</h3>
        <button
          type="button"
          className="button outline small"
          aria-haspopup="dialog"
          onClick={() => setShowCalendar(true)}
        >
          <CalendarDays size={17} aria-hidden="true" /> Choose dates
        </button>
      </div>
      <div className="date-fields">
        <Field label="Start date">
          <input
            name="startDate"
            type="date"
            min={firstDate}
            max={lastDate}
            value={startDate}
            required
            onChange={(event) => {
              const start = event.target.value;
              const end =
                start && tripDateIssue(start, endDate) ? start : endDate;
              onChange({ startDate: start, endDate: end });
            }}
          />
        </Field>
        <Field label="End date">
          <input
            name="endDate"
            type="date"
            min={startDate || firstDate}
            max={lastTripDate(startDate) ?? lastDate}
            value={endDate}
            required
            aria-describedby={hintId}
            aria-invalid={Boolean(issue) || undefined}
            onChange={(event) =>
              onChange({ startDate, endDate: event.target.value })
            }
          />
        </Field>
      </div>
      <p id={hintId} className={issue ? "error" : undefined} aria-live="polite">
        {issue ??
          (duration
            ? `${duration} ${duration === 1 ? "day" : "days"} including arrival and departure.`
            : `Select a range of up to ${MAX_TRIP_DAYS} days.`)}
      </p>
      {showCalendar && (
        <TripCalendar
          range={range}
          onApply={onChange}
          onClose={() => setShowCalendar(false)}
        />
      )}
    </div>
  );
}
