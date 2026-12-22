import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
  if (await prisma.cinema.count()) return;

  const rows = ["A", "B", "C", "D", "E", "F", "G", "H"];
  const seats = rows.flatMap((row) =>
    Array.from({ length: 10 }, (_, i) => ({
      row,
      number: i + 1,
      type: row === "H" ? ("VIP" as const) : ("STANDARD" as const),
    })),
  );

  await prisma.cinema.create({
    data: {
      name: "CinéPlace",
      city: "Abidjan",
      rooms: {
        create: [1, 2, 3, 4].map((n) => ({
          name: `Salle ${n}`,
          seats: { create: seats },
        })),
      },
    },
  });
}

main().finally(() => prisma.$disconnect());