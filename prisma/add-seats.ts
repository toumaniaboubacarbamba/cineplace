import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

async function main() {
  const rooms = await prisma.room.findMany();
  const data = rooms.flatMap(({ id: roomId }) => [
    ...[0, 11].map((number) => ({ roomId, row: "A", number, type: "PMR" as const })),
    ...["B", "C", "D", "E", "F", "G", "H"].flatMap((row) => [
      { roomId, row, number: 0, type: "SOLO" as const },
      { roomId, row, number: 11, type: "DUO" as const },
    ]),
  ]);
  await prisma.seat.createMany({ data, skipDuplicates: true });
}

main().finally(() => prisma.$disconnect());