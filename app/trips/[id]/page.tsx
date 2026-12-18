import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  ClipboardCheck,
  Compass,
  MapPinned,
  Pencil,
  PlaneTakeoff,
  Route,
  Users,
  Wallet,
} from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { mutateTrip } from "@/lib/actions";
import { catalogDestination } from "@/lib/city-search";
import { money, tripRangeLabel } from "@/lib/planning";
import { Budget, TripButton } from "@/components/budget";
import { Checklist, Itinerary } from "@/components/itinerary";
import { MapPanel } from "@/components/map-panel";
import { WeatherPanel } from "@/components/travel-data";
import { ShareControls } from "@/components/share-controls";
import { manageShare } from "@/lib/sharing";
import { TripExport } from "@/components/trip-export";
export const metadata = { title: "Trip workspace" };
const sections = [
  { id: "itinerary", label: "Itinerary", Icon: Route },
  { id: "trip-map", label: "Map", Icon: MapPinned },
  { id: "budget", label: "Budget", Icon: Wallet },
  { id: "checklist", label: "Checklist", Icon: ClipboardCheck },
];

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser();
  const trip = await db.trip.findFirst({
    where: { id, userId: user.id },
    include: {
      days: {
        orderBy: { date: "asc" },
        include: { activities: { orderBy: { position: "asc" } } },
      },
      expenses: { orderBy: { createdAt: "desc" } },
      checklist: { orderBy: { createdAt: "asc" } },
      places: true,
      undo: { select: { revision: true } },
      allocations: true,
      share: {
        select: {
          itinerary: true,
          budget: true,
          checklist: true,
          notes: true,
          expiresAt: true,
        },
      },
    },
  });
  if (!trip) notFound();
  const now = new Date();
  const defaultExpiry = new Date(now.getTime() + 7 * 86400000)
    .toISOString()
    .slice(0, 10);
  const photo = catalogDestination(trip.destination)?.image;
  const action = mutateTrip.bind(null, id);
  const activities = trip.days.flatMap((day) => day.activities);
  const completedActivities = activities.filter(
    (activity) => activity.completed,
  ).length;
  const packed = trip.checklist.filter((item) => item.completed).length;
  const days = trip.days.map((day, index) => ({
    id: day.id,
    date: day.date,
    stops: day.activities.map(
      ({ id, title, latitude, longitude, locked, fixedTime }) => ({
        id,
        title,
        latitude,
        longitude,
        locked,
        fixedTime,
      }),
    ),
    places: day.activities.flatMap((item) =>
      item.latitude !== null && item.longitude !== null
        ? [
            {
              title: item.title,
              id: item.id,
              sequence: item.position + 1,
              day: index,
              locked: item.locked,
              fixedTime: item.fixedTime,
              category: "Itinerary",
              latitude: item.latitude,
              longitude: item.longitude,
            },
          ]
        : [],
    ),
  }));
  return (
    <div className="shell page trip-workspace">
      <Link className="text-link trip-back" href="/dashboard">
        <ArrowLeft size={17} aria-hidden="true" /> My trips
      </Link>
      <header className="trip-banner">
        <div className="trip-banner-content">
          <h1>{trip.destination}</h1>
          <ul className="trip-banner-details">
            <li>
              <CalendarDays size={18} aria-hidden="true" />{" "}
              {tripRangeLabel(trip.startDate, trip.endDate)}
            </li>
            <li>
              <PlaneTakeoff size={18} aria-hidden="true" /> From{" "}
              {trip.departure}
            </li>
            <li>
              <Users size={18} aria-hidden="true" /> {trip.travelers}{" "}
              {trip.travelers === 1 ? "traveler" : "travelers"}
            </li>
          </ul>
          <ul className="trip-banner-preferences">
            {[trip.style, trip.accommodation, trip.transportation].map(
              (value, index) => (
                <li key={index}>{value}</li>
              ),
            )}
          </ul>
          <Link
            href={"/trips/" + id + "/edit"}
            className="button trip-edit-button"
          >
            <Pencil size={16} aria-hidden="true" /> Edit trip
          </Link>
        </div>
        <div
          className={`trip-banner-cover ${photo ? "" : "destination-pattern"}`}
          aria-hidden="true"
        >
          {photo ? (
            <Image
              src={photo}
              alt=""
              fill
              sizes="(max-width: 700px) 100vw, 46vw"
            />
          ) : (
            <Compass size={120} strokeWidth={0.85} />
          )}
        </div>
      </header>
      <dl className="trip-stats">
        <div className="panel">
          <dt>
            <Route size={18} aria-hidden="true" /> Activities completed
          </dt>
          <dd>
            {completedActivities} of {activities.length}
          </dd>
        </div>
        <div className="panel">
          <dt>
            <Wallet size={18} aria-hidden="true" /> Trip budget
          </dt>
          <dd>{money(trip.budget, trip.currency)}</dd>
        </div>
        <div className="panel">
          <dt>
            <ClipboardCheck size={18} aria-hidden="true" /> Checklist completed
          </dt>
          <dd>
            {packed} of {trip.checklist.length}
          </dd>
        </div>
      </dl>
      <nav className="trip-nav" aria-label="Trip sections">
        {sections.map(({ id: section, label, Icon }) => (
          <a key={section} href={"#" + section}>
            <Icon size={18} aria-hidden="true" /> {label}
          </a>
        ))}
      </nav>
      <div className="trip-workspace-grid">
        <Itinerary
          destination={trip.destination}
          days={trip.days}
          currency={trip.currency}
          action={action}
          revision={trip.revision}
          canUndo={trip.undo?.revision === trip.revision}
          transport={trip.transportation}
        />
        <div className="stack">
          <MapPanel
            tripId={trip.id}
            revision={trip.revision}
            latitude={trip.latitude}
            longitude={trip.longitude}
            days={days}
            saved={trip.places}
            action={action}
          />
          <WeatherPanel
            latitude={trip.latitude}
            longitude={trip.longitude}
            start={trip.startDate}
            end={trip.endDate}
            action={action}
            checklist={trip.checklist.map((item) => item.title)}
          />
        </div>
      </div>
      <div className="trip-workspace-grid trip-resources">
        <Budget
          action={action}
          expenses={trip.expenses}
          currency={trip.currency}
          budget={trip.budget}
          travelers={trip.travelers}
          days={trip.days.length}
          tripId={trip.id}
          allocations={trip.allocations}
        />
        <Checklist items={trip.checklist} action={action} />
      </div>
      <section className="panel trip-settings">
        <h2>Trip settings</h2>
        <TripButton
          action={action}
          operation={trip.archivedAt ? "restoreTrip" : "archiveTrip"}
          label={trip.archivedAt ? "Restore trip" : "Archive trip"}
        />
        <TripButton
          action={action}
          operation="deleteTrip"
          label="Delete trip"
          confirm="Permanently delete this trip and its itinerary, expenses and checklist?"
        />
      </section>
      <ShareControls
        tripId={trip.id}
        action={manageShare.bind(null, trip.id)}
        defaultExpiry={defaultExpiry}
        settings={
          trip.share && trip.share.expiresAt > now
            ? {
                ...trip.share,
                expiry: trip.share.expiresAt.toISOString().slice(0, 10),
              }
            : undefined
        }
      />
      <TripExport id={trip.id} />
    </div>
  );
}
