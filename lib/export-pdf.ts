import { readFile } from "node:fs/promises";
import { join } from "node:path";
import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import { catalogDestination } from "./city-search";
import credits from "./destination-credits.json";
import { budgetSummary, money, tripDayLabel, tripRangeLabel } from "./planning";
import { formatMinute, scheduledStart } from "./schedule";
import type { DocumentSections, TripDocument } from "./trip-document";

export async function tripPdf(trip: TripDocument, sections: DocumentSections) {
  const font = join(process.cwd(), "public/fonts/NotoSans-Regular.ttf");
  const pdf = new PDFDocument({
    size: "A4",
    margin: 48,
    bufferPages: true,
    font,
    info: { Title: "TripPilot · " + trip.destination, Author: "TripPilot" },
  });
  const chunks: Buffer[] = [];
  const finished = new Promise<Buffer>((resolve, reject) => {
    pdf.on("data", (chunk: Buffer) => chunks.push(chunk));
    pdf.on("end", () => resolve(Buffer.concat(chunks)));
    pdf.on("error", reject);
  });
  const green = "#155949",
    ink = "#182925",
    muted = "#475e55";
  const body = (text: string) =>
    pdf.fontSize(10).fillColor(ink).text(text, { lineGap: 2 });
  function space(height: number) {
    if (pdf.y + height > pdf.page.height - pdf.page.margins.bottom - 8)
      pdf.addPage();
  }
  function heading(text: string, size = 17) {
    space(55);
    pdf.moveDown(0.5).fontSize(size).fillColor(green).text(text);
    pdf.moveDown(0.35);
  }
  pdf
    .fontSize(11)
    .fillColor(green)
    .text("TripPilot  /  Travel planner", { characterSpacing: 1 });
  pdf.moveDown(0.6).fontSize(30).fillColor(ink).text(trip.destination);
  body(
    `${tripRangeLabel(trip.startDate, trip.endDate)} · ${trip.travelers} ${trip.travelers === 1 ? "traveler" : "travelers"}`,
  );
  body(
    `From ${trip.departure} · ${trip.pace} pace · ${trip.style} · ${trip.transportation}`,
  );
  const city = catalogDestination(trip.destination);
  const photo = city?.image.split("?")[0];
  if (city && photo) {
    try {
      const image = await readFile(join(process.cwd(), "public", photo));
      pdf.moveDown(0.7);
      pdf.image(image, { fit: [499, 180], align: "center" });
      const credit = credits[city.id as keyof typeof credits];
      if (credit) {
        pdf.fontSize(8).fillColor(muted)
          .text(`Photo by ${credit.artist} · `, { link: credit.source, continued: true })
          .text(credit.license, { link: credit.licenseUrl, underline: true, continued: false });
      }
      pdf.moveDown(0.65);
    } catch {
      /* The trip details remain available when a cover format is unsupported. */
    }
  }
  const mapUrl =
    "https://www.google.com/maps/search/?" +
    new URLSearchParams({
      api: "1",
      query: `${trip.latitude},${trip.longitude}`,
    });
  const qr = await QRCode.toBuffer(mapUrl, { width: 132, margin: 1 });
  space(80);
  const mapY = pdf.y + 6;
  pdf.image(qr, pdf.page.margins.left, mapY, { width: 58 });
  pdf
    .fillColor(green)
    .fontSize(11)
    .text("Open destination map", pdf.page.margins.left + 72, mapY + 9, {
      link: mapUrl,
      underline: true,
    });
  pdf
    .fillColor(muted)
    .fontSize(9)
    .text("Scan the code to open the destination coordinates.");
  pdf.x = pdf.page.margins.left;
  pdf.y = mapY + 66;

  if (sections.itinerary) {
    heading("Day-by-day itinerary");
    trip.days.forEach((day, index) => {
      heading(`Day ${index + 1} · ${tripDayLabel(day.date)}`, 13);
      if (!day.activities.length) body("No activities scheduled.");
      for (const item of day.activities) {
        space(72);
        const start = scheduledStart(item);
        pdf
          .fontSize(11)
          .fillColor(green)
          .text(
            `${formatMinute(start)}–${formatMinute(start + item.duration)}  ${item.title}`,
          );
        body(
          `${item.duration} min · ${item.transportation} · ${item.sourceName ?? (item.origin === "manual" ? "User-entered activity" : "Planning suggestion")}`,
        );
        if (item.description) body(item.description);
        if (item.sourceUrl)
          pdf
            .fontSize(9)
            .fillColor(green)
            .text("Place information", {
              link: item.sourceUrl,
              underline: true,
            });
        if (sections.notes && item.notes) body(item.notes);
        pdf.moveDown(0.35);
      }
      if (sections.notes && day.notes) {
        space(35);
        body(`Day notes · ${day.notes}`);
      }
    });
  }
  if (sections.budget) {
    heading("Travel budget");
    const summary = budgetSummary(trip.budget, trip.travelers, trip.expenses);
    body(
      `Total ${money(trip.budget, trip.currency)} · Planned ${money(summary.planned, trip.currency)} · Actual ${money(summary.actual, trip.currency)} · Remaining ${money(summary.remaining, trip.currency)}`,
    );
    for (const item of trip.expenses) {
      space(44);
      body(
        `${item.spentOn ?? "Undated"}  ${item.title}  ·  ${item.category}  ·  ${item.actual ? "Actual" : "Planned"}  ·  ${money(item.amount, trip.currency)}`,
      );
      if (sections.notes && item.notes) body(item.notes);
    }
  }
  if (sections.checklist) {
    heading("Packing checklist");
    for (const item of trip.checklist) {
      space(28);
      body(
        `${item.completed ? "Packed" : "To pack"} · ${item.title} (${item.category})`,
      );
    }
  }
  const range = pdf.bufferedPageRange();
  for (let index = range.start; index < range.start + range.count; index++) {
    pdf.switchToPage(index);
    const { width, height, margins } = pdf.page;
    const savedMargin = margins.bottom;
    margins.bottom = 0;
    pdf
      .moveTo(48, height - 42)
      .lineTo(width - 48, height - 42)
      .strokeColor("#d0ddd1")
      .stroke();
    pdf
      .fontSize(8)
      .fillColor(muted)
      .text(
        `TripPilot · Generated ${new Date().toISOString().slice(0, 10)}  /  ${index + 1} of ${range.count}`,
        48,
        height - 33,
        { width: width - 96, align: "right", lineBreak: false },
      );
    margins.bottom = savedMargin;
  }
  pdf.end();
  return finished;
}
