ALTER TABLE "Session" ADD COLUMN "id" TEXT;
UPDATE "Session" SET "id" = lower(hex(randomblob(16))) WHERE "id" IS NULL;
CREATE UNIQUE INDEX "Session_id_key" ON "Session"("id");
ALTER TABLE "UserPreferences" ADD COLUMN "timeZone" TEXT NOT NULL DEFAULT 'Europe/Riga';

ALTER TABLE "Trip" ADD COLUMN "pace" TEXT NOT NULL DEFAULT 'Balanced';
ALTER TABLE "Trip" ADD COLUMN "timeZone" TEXT;
ALTER TABLE "Trip" ADD COLUMN "archivedAt" DATETIME;
ALTER TABLE "Trip" ADD COLUMN "revision" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "Activity" ADD COLUMN "origin" TEXT NOT NULL DEFAULT 'manual';
ALTER TABLE "Activity" ADD COLUMN "locked" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Activity" ADD COLUMN "fixedTime" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Activity" ADD COLUMN "startMinute" INTEGER;
ALTER TABLE "Activity" ADD COLUMN "category" TEXT;
ALTER TABLE "Activity" ADD COLUMN "sourceName" TEXT;
ALTER TABLE "Activity" ADD COLUMN "sourceUrl" TEXT;
ALTER TABLE "Activity" ADD COLUMN "description" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Activity" ADD COLUMN "plannedFor" TEXT;
-- Historical rows have no reliable authorship. Treat them as manual so regeneration preserves them.

ALTER TABLE "Expense" ADD COLUMN "spentOn" TEXT;
ALTER TABLE "Expense" ADD COLUMN "notes" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Expense" ADD COLUMN "originalAmount" INTEGER;
ALTER TABLE "Expense" ADD COLUMN "originalCurrency" TEXT;
ALTER TABLE "Expense" ADD COLUMN "exchangeRate" TEXT;
ALTER TABLE "Expense" ADD COLUMN "exchangeDate" TEXT;
CREATE INDEX "Expense_tripId_spentOn_idx" ON "Expense"("tripId", "spentOn");

CREATE TABLE "BudgetAllocation" (
    "tripId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "percent" INTEGER NOT NULL CHECK ("percent" BETWEEN 0 AND 100),
    PRIMARY KEY ("tripId", "category"),
    CONSTRAINT "BudgetAllocation_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "Trip" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "TripShare" (
    "tripId" TEXT NOT NULL PRIMARY KEY,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "itinerary" BOOLEAN NOT NULL DEFAULT true,
    "budget" BOOLEAN NOT NULL DEFAULT false,
    "checklist" BOOLEAN NOT NULL DEFAULT false,
    "notes" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TripShare_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "Trip" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "TripShare_tokenHash_key" ON "TripShare"("tokenHash");
CREATE INDEX "TripShare_expiresAt_idx" ON "TripShare"("expiresAt");

CREATE TABLE "TripUndo" (
    "tripId" TEXT NOT NULL PRIMARY KEY,
    "revision" INTEGER NOT NULL,
    "snapshot" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TripUndo_tripId_fkey" FOREIGN KEY ("tripId") REFERENCES "Trip" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
