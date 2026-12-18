import { z } from "zod";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { documentInclude, exportSections } from "@/lib/trip-document";
import { expenseCsv, tripCalendar } from "@/lib/export-data";
import { tripPdf } from "@/lib/export-pdf";
import { rateLimit } from "@/lib/limits";

const options = z.object({
  format: z.enum(["pdf", "csv", "ics"]).default("pdf"),
  section: z
    .enum(["complete", "itinerary", "budget", "checklist"])
    .default("complete"),
  notes: z.literal("on").optional(),
  finance: z.literal("on").optional(),
});
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await currentUser();
  if (!user) return new Response("Log in to export a trip.", { status: 401 });
  const limit = rateLimit("export:" + user.id, 20);
  if (!limit.allowed)
    return new Response("Try again shortly.", {
      status: 429,
      headers: { "Retry-After": String(limit.retryAfter) },
    });
  const input = options.safeParse(
    Object.fromEntries(new URL(request.url).searchParams),
  );
  if (!input.success)
    return new Response("Choose a supported export format.", { status: 400 });
  const { id } = await params;
  const trip = await db.trip.findFirst({
    where: { id, userId: user.id },
    include: documentInclude,
  });
  if (!trip) return new Response("Trip unavailable.", { status: 404 });
  const { format, notes, finance, section } = input.data;
  const type = {
    pdf: "application/pdf",
    csv: "text/csv; charset=utf-8",
    ics: "text/calendar; charset=utf-8",
  }[format];
  const filename = encodeURIComponent(
    `TripPilot-${trip.destination.replace(/[\\/\r\n]/g, "-")}.${format}`,
  ).replaceAll("'", "%27");
  try {
    const body =
      format === "pdf"
        ? new Uint8Array(
            await tripPdf(
              trip,
              exportSections(section, Boolean(finance), Boolean(notes)),
            ),
          )
        : format === "csv"
          ? expenseCsv(trip, Boolean(notes))
          : tripCalendar(trip, Boolean(notes));
    return new Response(body, {
      headers: {
        "Content-Type": type,
        "Content-Disposition": `attachment; filename="trippilot.${format}"; filename*=UTF-8''${filename}`,
        "Cache-Control": "private, no-store",
        "X-Robots-Tag": "noindex",
      },
    });
  } catch {
    return new Response(
      "The export could not be generated. Try again shortly.",
      { status: 503 },
    );
  }
}
