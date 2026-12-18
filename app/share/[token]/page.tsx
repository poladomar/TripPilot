import { notFound } from "next/navigation";
import { connection } from "next/server";
import { digest } from "@/lib/auth";
import { db } from "@/lib/db";
import { documentInclude } from "@/lib/trip-document";
import { TripDocumentView } from "@/components/trip-document";

export const metadata = {
  title: "Shared trip",
  robots: { index: false, follow: false, nocache: true },
};

export default async function Page({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  await connection();
  const { token } = await params;
  if (!/^[\w-]{43}$/.test(token)) notFound();
  const share = await db.tripShare.findUnique({
    where: { tokenHash: digest(token) },
    include: { trip: { include: documentInclude } },
  });
  if (!share || share.expiresAt <= new Date()) notFound();
  return (
    <TripDocumentView
      trip={share.trip}
      sections={share}
      caption="Shared trip"
    />
  );
}
