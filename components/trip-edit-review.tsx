"use client";

import { useEffect, useState } from "react";
import { convertMinor, toMinor } from "@/lib/money";
import { money, tripDayLabel } from "@/lib/planning";
import { Field } from "./form";

export type EditDay = {
  date: string;
  notes: string;
  activities: { title: string }[];
};
type Quote = {
  rate: number;
  date: string | null;
  stamp: string;
  entries: { title: string; before: string; after: string }[];
};

function CurrencyReview({
  id,
  from,
  to,
  budget,
}: {
  id: string;
  from: string;
  to: string;
  budget: string;
}) {
  const [attempt, retry] = useState(0);
  const [result, setResult] = useState<{ attempt: number; quote?: Quote }>();
  useEffect(() => {
    const request = new AbortController();
    fetch(`/api/trips/${id}/conversion?to=${encodeURIComponent(to)}`, {
      signal: request.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Unavailable");
        const quote = (await response.json()) as Quote;
        setResult({ attempt, quote });
      })
      .catch(() => {
        if (!request.signal.aborted) setResult({ attempt });
      });
    return () => request.abort();
  }, [id, to, attempt]);
  const quote = result?.attempt === attempt ? result.quote : undefined;
  let converted: string | undefined;
  if (quote) {
    try {
      converted = money(
        convertMinor(toMinor(budget, from), from, to, quote.rate),
        to,
      );
    } catch {
      /* The server also enforces the supported money range. */
    }
  }
  return (
    <div className="panel stack tight">
      <h3>Review currency conversion</h3>
      {!quote || !converted ? (
        <>
          <p role="status">
            {result?.attempt !== attempt
              ? "Loading reference rates…"
              : "A conversion preview is unavailable. Try again or keep the current currency."}
          </p>
          <input type="hidden" name="conversionStamp" value="" />
          {result?.attempt === attempt && (
            <button
              className="button outline small"
              type="button"
              onClick={() => retry((value) => value + 1)}
            >
              Retry rates
            </button>
          )}
        </>
      ) : (
        <>
          <p>
            1 {from} = {quote.rate} {to} · Frankfurter {quote.date}
          </p>
          <p>
            Trip budget after conversion <strong>{converted}</strong>
          </p>
          {quote.entries.length > 0 && (
            <details>
              <summary>Review {quote.entries.length} monetary entries</summary>
              <ul>
                {quote.entries.map((entry, index) => (
                  <li className="list-row" key={index}>
                    <span>{entry.title}</span>
                    <strong>
                      {entry.before} → {entry.after}
                    </strong>
                  </li>
                ))}
              </ul>
            </details>
          )}
          <input type="hidden" name="conversionStamp" value={quote.stamp} />
          <label className="row">
            <input type="checkbox" name="confirmConversion" required /> Apply
            these converted amounts
          </label>
        </>
      )}
    </div>
  );
}

export function TripEditReview({
  id,
  originalCurrency,
  currency,
  budget,
  destinationChanged,
  removed,
  dates,
}: {
  id: string;
  originalCurrency: string;
  currency: string;
  budget: string;
  destinationChanged: boolean;
  removed: EditDay[];
  dates: string[];
}) {
  const [removal, setRemoval] = useState("");
  const hasContent = removed.some(
    (day) => day.activities.length > 0 || day.notes,
  );
  return (
    <div className="stack">
      {destinationChanged && (
        <section className="panel stack tight">
          <h3>Review the new destination</h3>
          <p>
            Regeneration replaces activities on retained dates, including locked
            and manual activities. Keeping them marks them with the previous
            destination. Day notes for retained dates are kept.
          </p>
          <Field label="Activities from the previous destination">
            <select name="destinationChoice" required defaultValue="">
              <option value="" disabled>
                Choose an option
              </option>
              <option value="regenerate">
                Regenerate for the new destination
              </option>
              <option value="keep">Keep existing activities</option>
            </select>
          </Field>
          <a className="text-link" href={`/trips/${id}`}>
            Cancel and return to trip
          </a>
        </section>
      )}
      {hasContent && (
        <section className="panel stack tight">
          <h3>Review removed dates</h3>
          <p>
            These days and their notes will be removed. You can move the
            activities to a date in the new range.
          </p>
          <ul className="removed-days">
            {removed.map((day) => (
              <li className="stack tight" key={day.date}>
                <strong>
                  <time dateTime={day.date}>{tripDayLabel(day.date)}</time>
                </strong>
                {day.activities.length > 0 && (
                  <ul>
                    {day.activities.map((item, index) => (
                      <li key={index}>{item.title}</li>
                    ))}
                  </ul>
                )}
                {day.notes && <p>Day note · {day.notes}</p>}
              </li>
            ))}
          </ul>
          <Field label="Activities on removed dates">
            <select
              name="removeDates"
              required
              value={removal}
              onChange={(event) => setRemoval(event.target.value)}
            >
              <option value="" disabled>
                Choose what to do
              </option>
              <option value="move">Move activities to another date</option>
              <option value="discard">
                Delete listed activities and notes
              </option>
            </select>
          </Field>
          {removal === "move" && (
            <Field label="Move activities to">
              <select name="moveTo" required>
                {dates.map((day) => (
                  <option key={day} value={day}>
                    {tripDayLabel(day)}
                  </option>
                ))}
              </select>
            </Field>
          )}
        </section>
      )}
      {currency !== originalCurrency && (
        <CurrencyReview
          key={currency}
          id={id}
          from={originalCurrency}
          to={currency}
          budget={budget}
        />
      )}
    </div>
  );
}
