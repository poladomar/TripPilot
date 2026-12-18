import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
it("applies the migration and enforces unique accounts and cascading trip relationships", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec(
      readFileSync(
        "prisma/migrations/20261207000000_init/migration.sql",
        "utf8",
      ),
    );
    db.exec(
      "INSERT INTO User (id,email,name,password,updatedAt) VALUES ('owner','owner@example.test','Demo','hash',CURRENT_TIMESTAMP)",
    );
    expect(() =>
      db.exec(
        "INSERT INTO User (id,email,name,password,updatedAt) VALUES ('other','owner@example.test','Demo','hash',CURRENT_TIMESTAMP)",
      ),
    ).toThrow();
    db.exec(
      "INSERT INTO Session (token,userId,expiresAt) VALUES ('digest','owner',CURRENT_TIMESTAMP)",
    );
    db.exec(
      "INSERT INTO Trip (id,userId,destination,departure,latitude,longitude,startDate,endDate,travelers,budget,currency,style,accommodation,transportation,interests,updatedAt) VALUES ('trip','owner','Lisbon','Riga',38,-9,'2026-12-10','2026-12-12',1,50000,'EUR','Budget','Hostel','Walking','',CURRENT_TIMESTAMP)",
    );
    db.exec(
      "INSERT INTO ItineraryDay (id,tripId,date) VALUES ('day','trip','2026-12-10')",
    );
    expect(() =>
      db.exec(
        "INSERT INTO ItineraryDay (id,tripId,date) VALUES ('duplicate','trip','2026-12-10')",
      ),
    ).toThrow();
    db.exec(
      "INSERT INTO Activity (id,dayId,title,period,duration,position,transportation,notes,updatedAt) VALUES ('old','day','Existing activity','Morning',50,0,'Walking','Keep this note',CURRENT_TIMESTAMP)",
    );
    db.exec(
      readFileSync(
        "prisma/migrations/20261214000000_coursework_upgrade/migration.sql",
        "utf8",
      ),
    );
    expect(
      db
        .prepare("SELECT title, notes, origin FROM Activity WHERE id = 'old'")
        .get(),
    ).toEqual({
      title: "Existing activity",
      notes: "Keep this note",
      origin: "manual",
    });
    expect(
      db.prepare("SELECT id FROM Session WHERE token = 'digest'").get(),
    ).toMatchObject({ id: expect.any(String) });
    expect(
      db.prepare("SELECT revision FROM Trip WHERE id = 'trip'").get(),
    ).toEqual({ revision: 0 });
    db.exec(
      "INSERT INTO TripShare (tripId,tokenHash,expiresAt) VALUES ('trip','secret-hash','2030-01-01')",
    );
    db.exec("DELETE FROM User WHERE id='owner'");
    for (const name of [
      "Session",
      "Trip",
      "ItineraryDay",
      "Activity",
      "TripShare",
    ]) {
      expect(db.prepare("SELECT count(*) AS count FROM " + name).get()).toEqual(
        { count: 0 },
      );
    }
  } finally {
    db.close();
  }
});
