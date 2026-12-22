import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  movieId: z.string(),
  roomId: z.string(),
  startsAt: z.iso.datetime(),
  price: z.int().positive(),
  vipPrice: z.int().positive(),
});

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (user?.role !== "ADMIN")
    return Response.json({ error: "Accès refusé" }, { status: 403 });

  const body = schema.safeParse(await req.json().catch(() => null));
  if (!body.success)
    return Response.json({ error: "Données invalides" }, { status: 400 });

  const movie = await prisma.movie.findUnique({ where: { id: body.data.movieId } });
  const room = await prisma.room.findUnique({ where: { id: body.data.roomId } });
  if (!movie || !room)
    return Response.json({ error: "Film ou salle introuvable" }, { status: 404 });

  const startsAt = new Date(body.data.startsAt);
  // durée du film + 20 min de nettoyage
  const endsAt = new Date(startsAt.getTime() + ((movie.runtime || 120) + 20) * 60_000);

  const conflict = await prisma.screening.findFirst({
    where: { roomId: room.id, startsAt: { lt: endsAt }, endsAt: { gt: startsAt } },
  });
  if (conflict)
    return Response.json({ error: "Salle déjà occupée" }, { status: 409 });

  const screening = await prisma.screening.create({
    data: { ...body.data, startsAt, endsAt },
  });
  return Response.json(screening, { status: 201 });
}