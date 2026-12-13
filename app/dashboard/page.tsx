import Link from "next/link";
import { Plus } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { logout } from "@/lib/actions";
import { budgetSummary, major, money } from "@/lib/planning";
import { ExpenseChart } from "@/components/chart";
import { WeatherPanel } from "@/components/travel-data";
export const metadata = { title: "My trips" };
export default async function Page() {
  const user = await requireUser();
  const [trips, favorites] = await Promise.all([
    db.trip.findMany({
      where: { userId: user.id },
      orderBy: { startDate: "asc" },
      include: { expenses: true },
    }),
    db.favoriteDestination.findMany({
      where: { userId: user.id },
      include: { destination: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = trips.filter((trip) => trip.endDate >= today);
  const next = upcoming[0];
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
        title: "Trip details · " + trip.destination,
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
  function list(items: typeof trips, fallback: string) {
    return items.length ? (
      <ul>
        {items.map((trip) => (
          <li className="list-row" key={trip.id}>
            <div>
              <Link className="text-link" href={"/trips/" + trip.id}>
                {trip.destination}
              </Link>
              <p>
                {trip.startDate} – {trip.endDate} · {trip.travelers}{" "}
                {trip.travelers === 1 ? "traveler" : "travelers"}
              </p>
            </div>
            <span className="tag">{money(trip.budget, trip.currency)}</span>
          </li>
        ))}
      </ul>
    ) : (
      <p>{fallback}</p>
    );
  }
  return (
    <div className="shell page stack">
      <div className="split-heading">
        <div>
          <h1>Welcome, {user.name}</h1>
          <p>Manage your trips and saved destinations.</p>
        </div>
        <div className="row">
          <Link className="button primary" href="/trips/new">
            <Plus size={18} /> New trip
          </Link>
          <Link href="/dashboard/profile" className="button outline">
            Profile
          </Link>
          <form action={logout}>
            <button className="button outline">Log out</button>
          </form>
        </div>
      </div>
      <div className="grid">
        <section className="panel">
          <h2>Upcoming trips</h2>
          <strong className="metric">{upcoming.length}</strong>
        </section>
        <section className="panel">
          <h2>Next departure</h2>
          {next ? (
            <>
              <strong className="metric">
                {next.startDate < today
                  ? "In progress"
                  : Math.round(
                      (Date.parse(next.startDate) - Date.parse(today)) /
                        86400000,
                    ) + " days"}
              </strong>
              <p>{next.destination}</p>
            </>
          ) : (
            <p>No upcoming trips yet.</p>
          )}
        </section>
        <section className="panel">
          <h2>Estimated expenses</h2>
          {totals.size ? (
            [...totals].map(([currency, value]) => (
              <strong className="metric" key={currency}>
                {money(value.planned, currency)}
              </strong>
            ))
          ) : (
            <p>No planned expenses yet.</p>
          )}
        </section>
      </div>
      <div className="two">
        <section className="panel stack">
          <h2>Upcoming and current</h2>
          {list(upcoming, "Create a trip to start planning.")}
        </section>
        <section className="panel stack">
          <h2>Previous trips</h2>
          {list(
            trips.filter((trip) => trip.endDate < today),
            "Your past trips will appear here.",
          )}
        </section>
        <section className="panel stack">
          <h2>Saved destinations</h2>
          {favorites.length ? (
            favorites.map(({ destination }) => (
              <Link
                className="text-link"
                key={destination.id}
                href={"/destinations/" + destination.id}
              >
                {destination.name}, {destination.country}
              </Link>
            ))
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
            <p>
              Current conditions appear once you have an upcoming destination.
            </p>
          </section>
        )}
        <section className="panel stack">
          <h2>Travel spending</h2>
          {[...totals].map(([currency, value]) => (
            <ExpenseChart
              key={currency}
              currency={currency}
              data={[
                { name: "Planned", value: major(value.planned, currency) },
                { name: "Actual", value: major(value.actual, currency) },
              ]}
            />
          ))}
          {!totals.size && <p>Add expenses to see your spending breakdown.</p>}
        </section>
        <section className="panel stack">
          <h2>Recent activity</h2>
          {recent.length ? (
            recent.map((item) => (
              <div className="list-row" key={item.id}>
                <Link className="text-link" href={"/trips/" + item.tripId}>
                  {item.title}
                </Link>
                <time dateTime={item.at.toISOString()}>
                  {item.at.toISOString().slice(0, 10)}
                </time>
              </div>
            ))
          ) : (
            <p>Your latest trip updates will appear here.</p>
          )}
        </section>
      </div>
    </div>
  );
}
