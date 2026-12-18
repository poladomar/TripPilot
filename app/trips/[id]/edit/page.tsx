import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { saveTrip } from "@/lib/actions";
import { Wizard } from "@/components/wizard";
export const metadata = { title: "Edit trip" };
export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser();
  const trip = await db.trip.findFirst({ where: { id, userId: user.id } });
  if (!trip) notFound();
  const editDays = await db.itineraryDay.findMany({
    where: { tripId: id },
    orderBy: { date: "asc" },
    select: {
      date: true,
      notes: true,
      activities: { orderBy: { position: "asc" }, select: { title: true } },
    },
  });
  return (
    <div className="shell page planner">
      <header className="planner-heading">
        <Link className="text-link trip-back" href={"/trips/" + id}>
          <ArrowLeft size={17} aria-hidden="true" /> View trip
        </Link>
        <h1>Edit trip</h1>
        <p>
          Review changes to your destination, travel dates and budget before
          saving.
        </p>
      </header>
      <Wizard
        action={saveTrip.bind(null, id)}
        trip={trip}
        editDays={editDays}
      />
    </div>
  );
}
