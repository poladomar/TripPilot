import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { currencies, money } from "@/lib/planning";
import { conversionQuote } from "@/lib/trip-edit";
import { convertMinor } from "@/lib/money";
import { rateLimit } from "@/lib/limits";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await currentUser();
  if (!user)
    return Response.json(
      { error: "Log in to preview a conversion." },
      { status: 401 },
    );
  const limit = rateLimit("conversion:" + user.id, 20);
  if (!limit.allowed)
    return Response.json(
      { error: "Try again shortly." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter) } },
    );
  const currency = z
    .enum(currencies)
    .safeParse(new URL(request.url).searchParams.get("to"));
  if (!currency.success)
    return Response.json(
      { error: "Choose a supported currency." },
      { status: 400 },
    );
  const { id } = await params;
  const trip = await db.trip.findFirst({
    where: { id, userId: user.id },
    include: {
      expenses: true,
      days: {
        include: {
          activities: {
            where: { estimate: { not: null } },
            select: { title: true, estimate: true },
          },
        },
      },
    },
  });
  if (!trip)
    return Response.json({ error: "Trip unavailable." }, { status: 404 });
  try {
    const quote = await conversionQuote(
      trip.currency,
      currency.data,
      trip.expenses,
    );
    return Response.json(
      {
        rate: quote.rate,
        date: quote.date,
        stamp: quote.stamp,
        entries: [
          ...quote.expenses.map((expense) => ({
            title: expense.title,
            before: money(expense.before, trip.currency),
            after: money(expense.amount, currency.data),
          })),
          ...trip.days
            .flatMap((day) => day.activities)
            .map((activity) => ({
              title: `${activity.title} estimate`,
              before: money(activity.estimate!, trip.currency),
              after: money(
                convertMinor(
                  activity.estimate!,
                  trip.currency,
                  currency.data,
                  quote.rate,
                ),
                currency.data,
              ),
            })),
        ],
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return Response.json(
      { error: "Reference rates are temporarily unavailable." },
      { status: 503 },
    );
  }
}
