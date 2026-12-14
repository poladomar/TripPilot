import type { Prisma } from "@prisma/client";

export const documentInclude = {
  days: {
    orderBy: { date: "asc" },
    include: { activities: { orderBy: { position: "asc" } } },
  },
  expenses: { orderBy: { spentOn: "asc" } },
  checklist: { orderBy: { createdAt: "asc" } },
} as const satisfies Prisma.TripInclude;
export type TripDocument = Prisma.TripGetPayload<{
  include: typeof documentInclude;
}>;
export type DocumentSections = {
  itinerary: boolean;
  budget: boolean;
  checklist: boolean;
  notes: boolean;
};

export function exportSections(
  section: string,
  finance: boolean,
  notes: boolean,
): DocumentSections {
  return {
    itinerary: section === "complete" || section === "itinerary",
    budget: section === "budget" || (section === "complete" && finance),
    checklist: section === "checklist" || section === "complete",
    notes,
  };
}
