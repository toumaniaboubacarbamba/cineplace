import { prisma } from "@/lib/prisma";

export async function GET() {
  return Response.json(await prisma.room.findMany({ orderBy: { name: "asc" } }));
}