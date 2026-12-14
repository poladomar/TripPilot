import type { Activity, Prisma, Trip } from "@prisma/client";

type Version = Pick<Trip, "id" | "userId" | "revision">;

export async function changeRevision(
  tx: Prisma.TransactionClient,
  trip: Version,
) {
  const result = await tx.trip.updateMany({
    where: { id: trip.id, userId: trip.userId, revision: trip.revision },
    data: { revision: { increment: 1 } },
  });
  if (!result.count) throw new Error("This trip changed in another window");
}

export async function recordUndo(
  tx: Prisma.TransactionClient,
  trip: Version,
  dayIds: string[],
) {
  await changeRevision(tx, trip);
  const activities = await tx.activity.findMany({
    where: { dayId: { in: dayIds }, day: { tripId: trip.id } },
  });
  const fields = {
    snapshot: JSON.stringify({ dayIds, activities }),
    revision: trip.revision + 1,
    createdAt: new Date(),
  };
  await tx.tripUndo.upsert({
    where: { tripId: trip.id },
    create: { tripId: trip.id, ...fields },
    update: fields,
  });
}

export async function undoItinerary(
  tx: Prisma.TransactionClient,
  trip: Version,
) {
  const undo = await tx.tripUndo.findUnique({ where: { tripId: trip.id } });
  if (!undo || undo.revision !== trip.revision) return false;
  const { dayIds, activities } = JSON.parse(undo.snapshot) as {
    dayIds: string[];
    activities: Activity[];
  };
  const counts = await tx.itineraryDay.count({
    where: { id: { in: dayIds }, tripId: trip.id },
  });
  if (
    counts !== dayIds.length ||
    activities.some((activity) => !dayIds.includes(activity.dayId))
  )
    return false;
  await changeRevision(tx, trip);
  await tx.activity.deleteMany({
    where: { dayId: { in: dayIds }, day: { tripId: trip.id } },
  });
  await tx.activity.createMany({ data: activities });
  await tx.tripUndo.delete({ where: { tripId: trip.id } });
  return true;
}
