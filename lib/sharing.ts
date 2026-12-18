"use server";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { digest, requireUser } from "./auth";
import { db } from "./db";
import { allow } from "./limits";

export type ShareResult = { message: string; ok?: boolean; path?: string };

export async function manageShare(
  tripId: string,
  _: ShareResult,
  form: FormData,
): Promise<ShareResult> {
  const user = await requireUser();
  if (!z.string().min(1).max(80).safeParse(tripId).success)
    return { message: "Trip unavailable." };
  if (!allow("share:" + user.id, 12))
    return { message: "Too many link changes. Try again shortly." };
  const trip = await db.trip.findFirst({
    where: { id: tripId, userId: user.id },
    select: { id: true },
  });
  if (!trip) return { message: "Trip unavailable." };
  if (form.get("operation") === "revoke") {
    await db.tripShare.deleteMany({
      where: { tripId, trip: { userId: user.id } },
    });
    revalidatePath(`/trips/${tripId}`);
    return { message: "Sharing link revoked.", ok: true };
  }
  const expiry = z.iso.date().safeParse(form.get("expiry"));
  if (!expiry.success) return { message: "Choose a valid expiry date." };
  const expiresAt = new Date(`${expiry.data}T23:59:59.999Z`);
  if (expiresAt.getTime() <= Date.now())
    return { message: "Choose an expiry date in the future." };
  const itinerary = form.get("itinerary") === "on";
  const budget = form.get("budget") === "on";
  const checklist = form.get("checklist") === "on";
  if (!itinerary && !budget && !checklist)
    return { message: "Choose at least one section to share." };
  const token = randomBytes(32).toString("base64url");
  const settings = {
    tokenHash: digest(token),
    expiresAt,
    itinerary,
    budget,
    checklist,
    notes: itinerary && form.get("notes") === "on",
    createdAt: new Date(),
  };
  await db.tripShare.upsert({
    where: { tripId, trip: { userId: user.id } },
    create: { trip: { connect: { id: tripId, userId: user.id } }, ...settings },
    update: settings,
  });
  revalidatePath(`/trips/${tripId}`);
  return {
    message: "Sharing link is ready. Copy it before leaving this page.",
    ok: true,
    path: "/share/" + token,
  };
}
