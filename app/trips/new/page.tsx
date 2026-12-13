import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { saveTrip } from "@/lib/actions";
import { coordinates } from "@/lib/services";
import { Wizard } from "@/components/wizard";
export const metadata = { title: "Plan a trip" };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    destination?: string;
    latitude?: string;
    longitude?: string;
  }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const point = coordinates.safeParse(params);
  const initial =
    typeof params.destination === "string" &&
    params.destination.length <= 120 &&
    point.success
      ? { destination: params.destination, ...point.data }
      : undefined;
  return (
    <div className="shell page planner">
      <header className="planner-heading">
        <Link className="text-link trip-back" href="/dashboard">
          <ArrowLeft size={17} aria-hidden="true" /> My trips
        </Link>
        <h1>Plan a trip</h1>
        <p>Build an itinerary around your dates, budget and interests.</p>
      </header>
      <Wizard
        action={saveTrip.bind(null, null)}
        initial={initial}
        currency={user.preferences?.currency}
      />
    </div>
  );
}
