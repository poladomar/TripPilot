import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { clientKey, rateLimit } from "@/lib/limits";
import {
  attractions,
  coordinates,
  exchange,
  searchPlaces,
  weather,
} from "@/lib/services";
import { currencies } from "@/lib/planning";
const input = z.discriminatedUnion("type", [
  z.object({ type: z.literal("search"), q: z.string().trim().min(2).max(100) }),
  coordinates.extend({ type: z.literal("weather") }),
  coordinates.extend({ type: z.literal("attractions") }),
  z.object({
    type: z.literal("exchange"),
    from: z.enum(currencies),
    to: z.enum(currencies),
  }),
]);
export async function GET(request: NextRequest) {
  const query = input.safeParse(
    Object.fromEntries(request.nextUrl.searchParams),
  );
  if (!query.success)
    return NextResponse.json(
      { error: "Check the request parameters." },
      { status: 400 },
    );
  try {
    const user = await currentUser();
    const limit = rateLimit(
      user
        ? "travel:user:" + user.id
        : "travel:guest:" + clientKey(request.headers),
      user ? 90 : 50,
    );
    if (!limit.allowed)
      return NextResponse.json(
        { error: "Too many requests. Try again shortly." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfter) } },
      );
    const data = query.data;
    if (data.type === "search")
      return NextResponse.json(await searchPlaces(data.q));
    if (data.type === "exchange")
      return NextResponse.json(await exchange(data.from, data.to));
    const service = data.type === "weather" ? weather : attractions;
    return NextResponse.json(await service(data.latitude, data.longitude));
  } catch {
    return NextResponse.json(
      { error: "Travel data is temporarily unavailable." },
      { status: 503 },
    );
  }
}
