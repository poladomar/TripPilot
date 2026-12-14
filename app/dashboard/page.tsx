import Image from "next/image";
import Link from "next/link";
import { Bookmark, CalendarDays, Compass, Plus } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { logout, mutateTrip } from "@/lib/actions";
import {
  budgetSummary,
  dates,
  major,
  money,
  tripRangeLabel,
} from "@/lib/planning";
import { calendarDate } from "@/lib/schedule";
import { catalogDestination, cityQuery } from "@/lib/city-search";
import { ExpenseChart } from "@/components/chart";
import { WeatherPanel } from "@/components/travel-data";
import { TripButton } from "@/components/budget";
export const metadata = {
  title: "My trips",
  description:
    "Your private travel workspace, saved destinations and trip preparation.",
};

const filters = ["All", "Upcoming", "Active", "Completed", "Archived"] as const;
type TripStatus = Exclude<(typeof filters)[number], "All">;
function status(
  trip: { archivedAt: Date | null; startDate: string; endDate: string },
  today: string,
): TripStatus {
  if (trip.archivedAt) return "Archived";
  if (trip.endDate < today) return "Completed";
  return trip.startDate <= today ? "Active" : "Upcoming";
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; sort?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const filter = filters.find((option) => option === params.status) ?? "All";
  const sort =
    params.sort === "recent"
      ? "recent"
      : params.sort === "destination"
        ? "destination"
        : "date";
  const today = calendarDate(user.preferences?.timeZone ?? "Europe/Riga");
  const [trips, favorites] = await Promise.all([
    db.trip.findMany({
      where: { userId: user.id },
      orderBy: { startDate: "asc" },
      include: {
        expenses: true,
        checklist: { select: { completed: true } },
        days: { select: { activities: { select: { completed: true } } } },
      },
    }),
    db.favoriteDestination.findMany({
      where: { userId: user.id },
      include: { destination: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  const next = trips.find((trip) => status(trip, today) === "Upcoming");
  const ongoing = trips.find((trip) => status(trip, today) === "Active");
  const completed = trips.filter((trip) => trip.endDate < today);
  const countries = new Set(
    completed
      .map(
        (trip) =>
          catalogDestination(trip.destination)?.country ||
          cityQuery(trip.destination).country,
      )
      .filter(Boolean),
  );
  const selected = trips.filter(
    (trip) =>
      (filter === "All" ? !trip.archivedAt : status(trip, today) === filter) &&
      `${trip.destination} ${trip.departure}`
        .toLowerCase()
        .includes(q.toLowerCase()),
  );
  if (sort === "recent")
    selected.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  if (sort === "destination")
    selected.sort((a, b) => a.destination.localeCompare(b.destination));
  const totals = new Map<string, { planned: number; actual: number }>();
  for (const trip of trips) {
    const summary = budgetSummary(trip.budget, trip.travelers, trip.expenses);
    const entry = totals.get(trip.currency) ?? { planned: 0, actual: 0 };
    entry.planned += summary.planned;
    entry.actual += summary.actual;
    totals.set(trip.currency, entry);
  }
  const recent = trips
    .flatMap((trip) => [
      {
        id: trip.id,
        title: "Trip updated · " + trip.destination,
        at: trip.updatedAt,
        tripId: trip.id,
      },
      ...trip.expenses.map((expense) => ({
        id: expense.id,
        title: "Expense · " + expense.title,
        at: expense.updatedAt,
        tripId: trip.id,
      })),
    ])
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, 5);
  const nextDays = next
    ? Math.round((Date.parse(next.startDate) - Date.parse(today)) / 86400000)
    : 0;
  return (
    <div className="shell page stack dashboard">
      <header className="dashboard-intro">
        <div>
          <h1>Welcome, {user.name}</h1>
          <p>Keep your itinerary, spending and packing together.</p>
        </div>
        <div className="row">
          <Link className="button primary" href="/trips/new">
            <Plus size={18} aria-hidden="true" /> New trip
          </Link>
          <Link href="/dashboard/profile" className="button outline">
            Profile
          </Link>
          <form action={logout}>
            <button className="button outline">Log out</button>
          </form>
        </div>
      </header>
      <dl className="dashboard-stats">
        <div className="panel">
          <dt>Total trips</dt>
          <dd>{trips.length}</dd>
        </div>
        <div className="panel">
          <dt>Completed trips</dt>
          <dd>{completed.length}</dd>
        </div>
        <div className="panel">
          <dt>Visited countries</dt>
          <dd>{countries.size}</dd>
        </div>
        <div className="panel">
          <dt>Next departure</dt>
          <dd>
            {next
              ? `${nextDays} ${nextDays === 1 ? "day" : "days"}`
              : ongoing
                ? "Trip in progress"
                : "No date set"}
          </dd>
        </div>
      </dl>
      {(ongoing || next) && (
        <section className="panel split-heading dashboard-next">
          <div>
            <h2>{(ongoing ?? next)!.destination}</h2>
            <p>
              {ongoing ? "Travel dates in progress" : "Next upcoming trip"} ·{" "}
              {tripRangeLabel(
                (ongoing ?? next)!.startDate,
                (ongoing ?? next)!.endDate,
              )}
            </p>
          </div>
          <Link
            className="button primary"
            href={`/trips/${(ongoing ?? next)!.id}`}
          >
            Continue planning
          </Link>
        </section>
      )}
      <section className="stack" aria-labelledby="my-trips-title">
        <h2 id="my-trips-title">My trips</h2>
        <form className="panel dashboard-filters" action="/dashboard">
          <label className="field">
            Search trips
            <input type="search" name="q" defaultValue={q} maxLength={100} />
          </label>
          <label className="field">
            Trip status
            <select name="status" defaultValue={filter}>
              {filters.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>
          <label className="field">
            Sort trips
            <select name="sort" defaultValue={sort}>
              <option value="date">Travel date</option>
              <option value="recent">Recently edited</option>
              <option value="destination">Destination</option>
            </select>
          </label>
          <button className="button outline">Apply filters</button>
        </form>
        {selected.length ? (
          <div className="grid">
            {selected.map((trip) => {
              const photo = catalogDestination(trip.destination)?.image;
              const packed = trip.checklist.filter(
                (item) => item.completed,
              ).length;
              const activities = trip.days.flatMap((day) => day.activities);
              return (
                <article className="panel trip-tile" key={trip.id}>
                  <Link
                    href={`/trips/${trip.id}`}
                    className={`trip-tile-cover ${photo ? "" : "destination-pattern"}`}
                    aria-label={`Open ${trip.destination}`}
                  >
                    {photo ? (
                      <Image
                        src={photo}
                        alt=""
                        fill
                        sizes="(max-width: 560px) 100vw, (max-width: 850px) 50vw, 33vw"
                      />
                    ) : (
                      <Compass size={48} aria-hidden="true" strokeWidth={1} />
                    )}
                  </Link>
                  <div className="stack tight trip-tile-body">
                    <div className="row">
                      <span className="tag">{status(trip, today)}</span>
                      <strong>{money(trip.budget, trip.currency)}</strong>
                    </div>
                    <h3>
                      <Link className="text-link" href={`/trips/${trip.id}`}>
                        {trip.destination}
                      </Link>
                    </h3>
                    <p className="row">
                      <CalendarDays size={16} aria-hidden="true" />{" "}
                      {tripRangeLabel(trip.startDate, trip.endDate)}
                    </p>
                    <p>
                      {dates(trip.startDate, trip.endDate).length} days ·{" "}
                      {trip.travelers}{" "}
                      {trip.travelers === 1 ? "traveler" : "travelers"}
                    </p>
                    <p>
                      {activities.filter((item) => item.completed).length} of{" "}
                      {activities.length} activities completed
                    </p>
                    <label className="field">
                      Packing {packed} of {trip.checklist.length}
                      <progress
                        value={packed}
                        max={Math.max(1, trip.checklist.length)}
                      />
                    </label>
                    <div className="row">
                      <Link
                        href={`/trips/${trip.id}/edit`}
                        className="button outline small"
                      >
                        Edit
                      </Link>
                      <TripButton
                        action={mutateTrip.bind(null, trip.id)}
                        operation={
                          trip.archivedAt ? "restoreTrip" : "archiveTrip"
                        }
                        label={
                          trip.archivedAt ? "Restore trip" : "Archive trip"
                        }
                      />
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="panel stack">
            <p>
              {trips.length
                ? "No trips match the current filters."
                : "Your first trip starts with a destination and dates."}
            </p>
            <Link
              className="text-link"
              href={trips.length ? "/dashboard" : "/trips/new"}
            >
              {trips.length ? "Clear filters" : "Plan your first trip"}
            </Link>
          </div>
        )}
      </section>
      <div className="two">
        <section id="saved" className="panel stack">
          <h2 className="row">
            <Bookmark size={20} aria-hidden="true" /> Saved destinations
          </h2>
          {favorites.length ? (
            <ul>
              {favorites.map(({ destination }) => (
                <li className="list-row" key={destination.id}>
                  <Link
                    className="text-link"
                    href={`/destinations/${destination.id}`}
                  >
                    {destination.name}, {destination.country}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p>
              Save a city from the{" "}
              <Link className="text-link" href="/destinations">
                destination explorer
              </Link>
              .
            </p>
          )}
        </section>
        {next ? (
          <WeatherPanel
            latitude={next.latitude}
            longitude={next.longitude}
            compact
          />
        ) : (
          <section className="panel stack">
            <h2>Trip weather</h2>
            <p>Weather appears when you have an upcoming destination.</p>
          </section>
        )}
        <section className="panel stack">
          <h2>Travel spending</h2>
          {[...totals].map(([currency, value]) => (
            <div className="stack tight" key={currency}>
              <h3>{currency}</h3>
              <p>
                {money(value.planned, currency)} planned ·{" "}
                {money(value.actual, currency)} actual
              </p>
              <ExpenseChart
                currency={currency}
                data={[
                  { name: "Planned", value: major(value.planned, currency) },
                  { name: "Actual", value: major(value.actual, currency) },
                ]}
              />
            </div>
          ))}
          {!totals.size && (
            <p>Your spending breakdown appears when you add expenses.</p>
          )}
        </section>
        <section className="panel stack">
          <h2>Recent activity</h2>
          {recent.length ? (
            recent.map((item) => (
              <div className="list-row" key={item.id}>
                <Link className="text-link" href={`/trips/${item.tripId}`}>
                  {item.title}
                </Link>
                <time dateTime={item.at.toISOString()}>
                  {item.at.toISOString().slice(0, 10)}
                </time>
              </div>
            ))
          ) : (
            <p>Trip and expense updates appear here.</p>
          )}
        </section>
      </div>
    </div>
  );
}
