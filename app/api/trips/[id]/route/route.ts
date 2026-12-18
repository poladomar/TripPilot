import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/limits";
import { hasPoint, routeModes } from "@/lib/routing";
import { roadRoute } from "@/lib/road-routes";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await currentUser();
  if (!user)
    return Response.json(
      { error: "Log in to load this route." },
      { status: 401 },
    );
  const limit = rateLimit("routes:" + user.id, 30);
  if (!limit.allowed)
    return Response.json(
      { error: "Try again shortly." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } },
    );
  const query = z
    .object({ date: z.iso.date(), mode: z.enum(routeModes) })
    .safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!query.success)
    return Response.json(
      { error: "Choose a valid date and travel mode." },
      { status: 400 },
    );
  const { id } = await params;
  const day = await db.itineraryDay.findFirst({
    where: { tripId: id, date: query.data.date, trip: { userId: user.id } },
    include: { activities: { orderBy: { position: "asc" } } },
  });
  if (!day)
    return Response.json({ error: "Trip day unavailable." }, { status: 404 });
  const route = await roadRoute(
    day.activities.filter(hasPoint),
    query.data.mode,
  );
  return Response.json(
    { route },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
