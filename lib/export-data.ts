import type { TripDocument } from "./trip-document";
import { major } from "./planning";
import { scheduledStart } from "./schedule";

const cell = (value: string | number | null) => {
  const text = value == null ? "" : String(value);
  const safe =
    typeof value === "string" && /^[\s]*[=+\-@\t\r\n]/.test(text)
      ? "'" + text
      : text;
  return '"' + safe.replaceAll('"', '""') + '"';
};

export function expenseCsv(trip: TripDocument, includeNotes = false) {
  const header = [
    "Date",
    "Expense",
    "Category",
    "Type",
    "Amount",
    "Trip currency",
    "Original amount",
    "Original currency",
    "Rate",
    "Rate date",
    ...(includeNotes ? ["Notes"] : []),
  ];
  return (
    "\uFEFF" +
    [
      header,
      ...trip.expenses.map((expense) => [
        expense.spentOn,
        expense.title,
        expense.category,
        expense.actual ? "Actual" : "Planned",
        major(expense.amount, trip.currency),
        trip.currency,
        expense.originalAmount !== null && expense.originalCurrency
          ? major(expense.originalAmount, expense.originalCurrency)
          : null,
        expense.originalCurrency,
        expense.exchangeRate,
        expense.exchangeDate,
        ...(includeNotes ? [expense.notes] : []),
      ]),
    ]
      .map((row) => row.map(cell).join(","))
      .join("\r\n") +
    "\r\n"
  );
}

function escapeCalendar(value: string) {
  return value
    .replaceAll("\\", "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replaceAll(",", "\\,")
    .replaceAll(";", "\\;");
}
function timestamp(date: Date, utc: boolean) {
  return (
    date.toISOString().slice(0, 19).replace(/[-:]/g, "") + (utc ? "Z" : "")
  );
}
function localEventTime(
  date: string,
  minute: number,
  timeZone?: string | null,
) {
  const local = new Date(Date.parse(`${date}T00:00:00Z`) + minute * 60000);
  if (!timeZone) return timestamp(local, false);
  try {
    const format = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    let instant = local.getTime();
    for (let attempt = 0; attempt < 4; attempt++) {
      const parts = Object.fromEntries(
        format
          .formatToParts(new Date(instant))
          .map((part) => [part.type, part.value]),
      );
      const projection = Date.parse(
        `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}Z`,
      );
      const difference = local.getTime() - projection;
      if (!difference) return timestamp(new Date(instant), true);
      instant += difference;
    }
  } catch {
    /* An unknown destination timezone is exported as floating local time. */
  }
  return timestamp(local, false);
}

export function foldCalendar(line: string) {
  let bytes = 0;
  let result = "";
  for (const char of line) {
    const count = Buffer.byteLength(char);
    if (bytes + count > 75) {
      result += "\r\n ";
      bytes = 1;
    }
    result += char;
    bytes += count;
  }
  return result;
}

export function tripCalendar(
  trip: TripDocument,
  includeNotes = false,
  now = new Date(),
) {
  const events = trip.days.flatMap((day) =>
    day.activities.flatMap((activity) => {
      const start = scheduledStart(activity);
      const description = [
        activity.description,
        activity.transportation,
        includeNotes ? activity.notes : "",
      ]
        .filter(Boolean)
        .join("\n");
      return [
        "BEGIN:VEVENT",
        `UID:${activity.id}@trippilot`,
        `DTSTAMP:${timestamp(now, true)}`,
        `DTSTART:${localEventTime(day.date, start, trip.timeZone)}`,
        `DTEND:${localEventTime(day.date, start + activity.duration, trip.timeZone)}`,
        `SUMMARY:${escapeCalendar(activity.title)}`,
        `LOCATION:${escapeCalendar(trip.destination)}`,
        `DESCRIPTION:${escapeCalendar(description)}`,
        ...(activity.latitude !== null && activity.longitude !== null
          ? [`GEO:${activity.latitude};${activity.longitude}`]
          : []),
        "END:VEVENT",
      ];
    }),
  );
  return (
    [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//TripPilot//Travel itinerary//EN",
      "CALSCALE:GREGORIAN",
      ...events,
      "END:VCALENDAR",
    ]
      .map(foldCalendar)
      .join("\r\n") + "\r\n"
  );
}
