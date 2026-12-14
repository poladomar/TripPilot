import { CalendarDays, Compass, Users } from "lucide-react";
import type { DocumentSections, TripDocument } from "@/lib/trip-document";
import {
  budgetSummary,
  money,
  tripDayLabel,
  tripRangeLabel,
} from "@/lib/planning";
import { formatMinute, scheduledStart } from "@/lib/schedule";

export function TripDocumentView({
  trip,
  sections,
  caption,
}: {
  trip: TripDocument;
  sections: DocumentSections;
  caption: string;
}) {
  const budget = sections.budget
    ? budgetSummary(trip.budget, trip.travelers, trip.expenses)
    : null;
  return (
    <article className="shell page stack trip-document">
      <header className="panel stack">
        <div className="row text-link">
          <Compass size={21} aria-hidden="true" /> TripPilot · {caption}
        </div>
        <h1>{trip.destination}</h1>
        <p className="row">
          <CalendarDays size={18} aria-hidden="true" />{" "}
          {tripRangeLabel(trip.startDate, trip.endDate)}{" "}
          <Users size={18} aria-hidden="true" /> {trip.travelers}{" "}
          {trip.travelers === 1 ? "traveler" : "travelers"}
        </p>
        <p>
          {trip.pace} pace · {trip.style} · {trip.transportation}
        </p>
      </header>
      {sections.itinerary && (
        <section className="panel stack">
          <h2>Itinerary</h2>
          {trip.days.map((day, index) => (
            <section className="document-day stack tight" key={day.date}>
              <h3>
                Day {index + 1} ·{" "}
                <time dateTime={day.date}>{tripDayLabel(day.date)}</time>
              </h3>
              {day.activities.length > 0 ? (
                <ol>
                  {day.activities.map((item) => (
                    <li className="list-row" key={item.id}>
                      <div>
                        <strong>
                          {formatMinute(scheduledStart(item))} · {item.title}
                        </strong>
                        <p>
                          {item.duration} min · {item.transportation}
                        </p>
                        {item.description && <p>{item.description}</p>}
                        {sections.notes && item.notes && <p>{item.notes}</p>}
                      </div>
                      {item.sourceUrl && (
                        <a
                          className="text-link"
                          href={item.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {item.sourceName ?? "Place information"}
                        </a>
                      )}
                    </li>
                  ))}
                </ol>
              ) : (
                <p>No activities scheduled.</p>
              )}
              {sections.notes && day.notes && (
                <p className="document-notes">{day.notes}</p>
              )}
            </section>
          ))}
        </section>
      )}
      {sections.budget && budget && (
        <section className="panel stack">
          <h2>Budget</h2>
          <dl className="two budget-metrics">
            {[
              ["Total", trip.budget],
              ["Planned", budget.planned],
              ["Actual", budget.actual],
              ["Remaining", budget.remaining],
            ].map(([label, amount]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd className="metric">
                  {money(Number(amount), trip.currency)}
                </dd>
              </div>
            ))}
          </dl>
          <ul>
            {trip.expenses.map((expense) => (
              <li className="list-row" key={expense.id}>
                <div>
                  <strong>{expense.title}</strong>
                  <p>
                    {expense.category} · {expense.actual ? "Actual" : "Planned"}
                  </p>
                  {sections.notes && expense.notes && <p>{expense.notes}</p>}
                </div>
                <span>{money(expense.amount, trip.currency)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {sections.checklist && (
        <section className="panel stack">
          <h2>Packing checklist</h2>
          <ul>
            {trip.checklist.map((item) => (
              <li className="list-row" key={item.id}>
                <span>{item.title}</span>
                <span>{item.completed ? "Packed" : "To pack"}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
