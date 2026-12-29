import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  prismaKey?: string;
};

const SCHEMA_KEY = "20261229_scanned_at";

const connectionString =
  process.env.DATABASE_URL_POOLED ?? process.env.DATABASE_URL;

export const prisma =
  globalForPrisma.prismaKey === SCHEMA_KEY && globalForPrisma.prisma
    ? globalForPrisma.prisma
    : new PrismaClient({
        adapter: new PrismaPg({ connectionString }),
      });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
  globalForPrisma.prismaKey = SCHEMA_KEY;
}