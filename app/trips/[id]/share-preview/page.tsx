import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { documentInclude } from "@/lib/trip-document";
import { TripDocumentView } from "@/components/trip-document";
export const metadata = {
  title: "Sharing preview",
  robots: { index: false, follow: false },
};

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser();
  const trip = await db.trip.findFirst({
    where: { id, userId: user.id },
    include: { ...documentInclude, share: true },
  });
  if (!trip?.share) notFound();
  return (
    <TripDocumentView
      trip={trip}
      sections={trip.share}
      caption="Sharing preview"
    />
  );
}
