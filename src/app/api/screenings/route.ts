import { prisma } from "@/lib/prisma";

export async function GET() {
  const screenings = await prisma.screening.findMany({
    where: { startsAt: { gte: new Date() } },
    include: { movie: { select: { title: true } }, room: { select: { name: true } } },
    orderBy: { startsAt: "asc" },
  });
  return Response.json(screenings);
}