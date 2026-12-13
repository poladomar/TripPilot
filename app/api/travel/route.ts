import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { allow } from "@/lib/auth";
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
  if (!allow("travel:all", 120))
    return NextResponse.json(
      { error: "Too many requests. Try again shortly." },
      { status: 429 },
    );
  try {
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
