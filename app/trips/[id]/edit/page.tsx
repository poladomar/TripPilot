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
  return (
    <div className="shell page planner">
      <header className="planner-heading">
        <Link className="text-link trip-back" href={"/trips/" + id}>
          <ArrowLeft size={17} aria-hidden="true" /> View trip
        </Link>
        <h1>Edit trip</h1>
        <p>
          Activities and notes for any dates you remove will also be deleted.
        </p>
      </header>
      <Wizard action={saveTrip.bind(null, id)} trip={trip} />
    </div>
  );
}
