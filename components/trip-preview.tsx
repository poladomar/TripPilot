import Image from "next/image";
import {
  CalendarDays,
  Compass,
  MapPin,
  Moon,
  PlaneTakeoff,
  Sun,
  Sunrise,
  Users,
  Wallet,
} from "lucide-react";
import { catalogDestination } from "@/lib/city-search";
import {
  itinerary,
  minor,
  money,
  tripDateIssue,
  tripDayLabel,
  tripRangeLabel,
} from "@/lib/planning";
import { ActivityPhoto } from "./activity-photo";
import type { DateRange } from "./trip-dates";

const periodIcons = { Morning: Sunrise, Afternoon: Sun, Evening: Moon };

export function TripOverview({
  destination,
  departure,
  range,
  travelers,
  budget,
  currency,
}: {
  destination: string;
  departure: string;
  range: DateRange | null;
  travelers: string;
  budget: string;
  currency: string;
}) {
  const photo = catalogDestination(destination)?.image;
  const dateLabel =
    range && !tripDateIssue(range.startDate, range.endDate)
      ? tripRangeLabel(range.startDate, range.endDate)
      : "Choose dates";
  const details = [
    {
      Icon: MapPin,
      title: "Destination",
      value: destination || "Choose a city",
    },
    ...(departure
      ? [{ Icon: PlaneTakeoff, title: "Departure", value: departure }]
      : []),
    { Icon: CalendarDays, title: "Dates", value: dateLabel },
    {
      Icon: Users,
      title: "Travelers",
      value: Number(travelers) > 0 ? travelers : "Choose a number",
    },
    {
      Icon: Wallet,
      title: "Budget",
      value: budget
        ? money(minor(Number(budget), currency), currency)
        : "Set a budget",
    },
  ];

  return (
    <aside className="panel planner-overview" aria-label="Trip overview">
      <div
        className={`planner-cover ${photo ? "" : "destination-pattern"}`}
        aria-hidden="true"
      >
        {photo ? (
          <Image
            src={photo}
            alt=""
            fill
            sizes="(max-width: 760px) 100vw, 360px"
          />
        ) : (
          <Compass size={66} strokeWidth={1} />
        )}
      </div>
      <div className="planner-overview-body">
        <h2>Trip overview</h2>
        <dl>
          {details.map(({ Icon, title, value }) => (
            <div key={title}>
              <dt>
                <Icon size={17} aria-hidden="true" /> {title}
              </dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </aside>
  );
}

export function TripPreview({
  draft,
}: {
  draft: Parameters<typeof itinerary>[0] & {
    travelers: number;
    currency: string;
  };
}) {
  const days = itinerary(draft);
  const firstDay = days[0];
  if (!firstDay) return null;
  const allowance = Math.round(draft.budget / (days.length * draft.travelers));
  return (
    <section className="trip-preview stack" aria-label="Itinerary preview">
      <header className="row preview-heading">
        <div className="row">
          <CalendarDays size={20} aria-hidden="true" />
          <h3>Itinerary preview</h3>
        </div>
        <span className="tag">
          {days.length} {days.length === 1 ? "day" : "days"}
        </span>
      </header>
      <div className="stack tight">
        <p className="preview-date">
          Day 1 ·{" "}
          <time dateTime={firstDay.date}>{tripDayLabel(firstDay.date)}</time>
          <span className="activity-photo-note"> · Illustrative photos</span>
        </p>
        <ol className="preview-activities">
          {firstDay.activities.map((activity) => {
            const Icon = periodIcons[activity.period];
            return (
              <li key={activity.period}>
                <div className="preview-activity-copy">
                  <span className="preview-period">
                    <Icon size={17} aria-hidden="true" /> {activity.period}
                  </span>
                  <span>
                    <strong>{activity.title}</strong>
                    <small>
                      {activity.duration} min · {activity.transportation}
                    </small>
                  </span>
                </div>
                <ActivityPhoto title={activity.title} compact />
              </li>
            );
          })}
        </ol>
      </div>
      <div className="preview-budget row">
        <Wallet size={19} aria-hidden="true" />
        <span>Budget per traveler per day</span>
        <strong>{money(allowance, draft.currency)}</strong>
      </div>
    </section>
  );
}
