/* eslint-disable @typescript-eslint/no-require-imports */
const { spawnSync } = require("node:child_process");
const { lstatSync, realpathSync } = require("node:fs");
const { join } = require("node:path");
const { randomBytes, scryptSync } = require("node:crypto");
const { PrismaClient } = require("@prisma/client");

const directory = realpathSync(join(__dirname, "..", "prisma"));
const file = join(directory, "trippilot-coursework-demo.db");
try {
  if (!lstatSync(file).isFile() || realpathSync(file) !== file)
    throw new Error("Unsafe demo database location");
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
const database = "file:./trippilot-coursework-demo.db";
const env = { ...process.env, DATABASE_URL: database };
const root = join(__dirname, "..");
function run(args) {
  const processResult = spawnSync(process.execPath, args, {
    cwd: root,
    env,
    stdio: "inherit",
  });
  if (processResult.status !== 0)
    throw new Error("Could not initialize the demo database");
}
run([join(root, "scripts/migrate.cjs")]);
run([join(root, "prisma/seed.cjs")]);
const db = new PrismaClient({ datasourceUrl: database });
const password = "trippilot-demo-only";
const salt = randomBytes(16).toString("hex");
const at = (offset) =>
  new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);

async function seed() {
  const user = await db.user.upsert({
    where: { email: "demo@trippilot.example" },
    update: {},
    create: {
      email: "demo@trippilot.example",
      name: "Demo Traveler",
      password: salt + ":" + scryptSync(password, salt, 64).toString("hex"),
      preferences: { create: { currency: "EUR", timeZone: "Europe/Riga" } },
    },
  });
  await db.favoriteDestination.upsert({
    where: { userId_destinationId: { userId: user.id, destinationId: "riga" } },
    update: {},
    create: { userId: user.id, destinationId: "riga" },
  });
  const existing = await db.trip.findFirst({
    where: { id: "coursework-barcelona-demo", userId: user.id },
  });
  if (!existing)
    await db.trip.create({
      data: {
        id: "coursework-barcelona-demo",
        userId: user.id,
        destination: "Barcelona, Spain",
        departure: "Riga, Latvia",
        latitude: 41.38879,
        longitude: 2.15899,
        startDate: at(4),
        endDate: at(6),
        travelers: 2,
        budget: 120000,
        currency: "EUR",
        style: "Cultural",
        pace: "Balanced",
        timeZone: "Europe/Madrid",
        accommodation: "Hotel",
        transportation: "Public transit",
        interests: "Museums,Food,Historical landmarks",
        days: {
          create: [
            {
              date: at(4),
              notes:
                "Example note for the report. Check venue access before leaving.",
              activities: {
                create: [
                  {
                    title: "Sagrada Família",
                    description:
                      "Demo itinerary stop. Confirm admission and hours with the venue.",
                    category: "landmark",
                    latitude: 41.4036,
                    longitude: 2.1744,
                    origin: "manual",
                    period: "Morning",
                    startMinute: 540,
                    position: 0,
                    duration: 85,
                    transportation: "Walking",
                    notes: "Sample appointment",
                    locked: true,
                    fixedTime: true,
                  },
                  {
                    title: "Explore a local food market",
                    description: "General planning suggestion",
                    category: "food",
                    origin: "generated",
                    period: "Afternoon",
                    startMinute: 780,
                    position: 1,
                    duration: 70,
                    transportation: "Public transit",
                    notes: "",
                  },
                  {
                    title: "Parc de la Ciutadella",
                    description: "Demo itinerary stop",
                    category: "park",
                    latitude: 41.3882,
                    longitude: 2.1861,
                    origin: "manual",
                    period: "Afternoon",
                    startMinute: 925,
                    position: 2,
                    duration: 65,
                    transportation: "Walking",
                    notes: "",
                  },
                  {
                    title: "Explore local dinner options",
                    category: "meal",
                    origin: "generated",
                    period: "Evening",
                    startMinute: 1110,
                    position: 3,
                    duration: 75,
                    transportation: "Walking",
                    notes: "",
                    fixedTime: true,
                  },
                ],
              },
            },
            {
              date: at(5),
              activities: {
                create: [
                  {
                    title: "Visit a museum",
                    category: "museum",
                    origin: "generated",
                    period: "Morning",
                    startMinute: 580,
                    duration: 90,
                    position: 0,
                    transportation: "Public transit",
                    notes: "",
                  },
                ],
              },
            },
            {
              date: at(6),
              activities: {
                create: [
                  {
                    title: "Spend time on the waterfront",
                    category: "walk",
                    origin: "generated",
                    period: "Morning",
                    startMinute: 595,
                    duration: 90,
                    position: 0,
                    transportation: "Walking",
                    notes: "",
                  },
                ],
              },
            },
          ],
        },
        expenses: {
          create: [
            {
              title: "Hotel estimate",
              category: "Accommodation",
              amount: 36000,
              actual: false,
              spentOn: at(4),
              notes: "Demonstration estimate",
            },
            {
              title: "Airport transfer",
              category: "Transportation",
              amount: 2800,
              actual: true,
              spentOn: at(4),
              notes: "Demonstration expense",
            },
            {
              title: "Lunch",
              category: "Food",
              amount: 3600,
              actual: true,
              spentOn: at(4),
            },
            {
              title: "Museum budget",
              category: "Attractions",
              amount: 6500,
              actual: false,
              spentOn: at(5),
            },
          ],
        },
        places: {
          create: [
            {
              title: "Example accommodation area",
              category: "Accommodation",
              latitude: 41.3917,
              longitude: 2.1649,
            },
          ],
        },
        checklist: {
          create: [
            {
              title: "Save travel confirmations",
              category: "Documents",
              completed: true,
            },
            { title: "Pack a charger", category: "Electronics" },
            {
              title: "Pack comfortable shoes",
              category: "Clothing",
              completed: true,
            },
            { title: "Pack a rain layer", category: "Travel essentials" },
          ],
        },
      },
    });
  console.log("Demo database ready at prisma/trippilot-coursework-demo.db");
  console.log("Demo sign-in: demo@trippilot.example / trippilot-demo-only");
}
seed()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
