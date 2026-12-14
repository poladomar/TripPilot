import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { documentInclude, exportSections } from "@/lib/trip-document";
import { TripDocumentView } from "@/components/trip-document";
import { PrintButton } from "@/components/trip-export";
export const metadata = {
  title: "Print itinerary",
  robots: { index: false, follow: false },
};

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ section?: string; finance?: string; notes?: string }>;
}) {
  const { id } = await params;
  const options = await searchParams;
  const user = await requireUser();
  const trip = await db.trip.findFirst({
    where: { id, userId: user.id },
    include: documentInclude,
  });
  if (!trip) notFound();
  const section = ["complete", "itinerary", "budget", "checklist"].includes(
    options.section ?? "",
  )
    ? options.section!
    : "itinerary";
  return (
    <>
      <PrintButton />
      <TripDocumentView
        trip={trip}
        sections={exportSections(
          section,
          options.finance === "on",
          options.notes === "on",
        )}
        caption="Print itinerary"
      />
    </>
  );
}
