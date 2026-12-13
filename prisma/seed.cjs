/* eslint-disable @typescript-eslint/no-require-imports */
const { PrismaClient } = require("@prisma/client");
const catalog = require("../lib/catalog.json");
const db = new PrismaClient();
async function main() {
  for (const { photoSource, ...destination } of catalog) {
    void photoSource;
    await db.destination.upsert({
      where: { id: destination.id },
      create: destination,
      update: destination,
    });
  }
  console.log("Seeded the curated demonstration destination catalog.");
}
main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
