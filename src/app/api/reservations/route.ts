import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma/client";
import { seatPrice } from "@/lib/seat";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Connecte-toi pour réserver" }, { status: 401 });

  const { screeningId, seatIds } = await req.json().catch(() => ({}));
  if (typeof screeningId !== "string" || !Array.isArray(seatIds) || !seatIds.length || seatIds.length > 8)
    return Response.json({ error: "Choisis de 1 à 8 sièges" }, { status: 400 });

  const screening = await prisma.screening.findUnique({ where: { id: screeningId } });
  if (!screening || screening.startsAt < new Date())
    return Response.json({ error: "Séance indisponible" }, { status: 404 });

  const seats = await prisma.seat.findMany({
    where: { id: { in: seatIds }, roomId: screening.roomId },
  });
  if (seats.length !== seatIds.length)
    return Response.json({ error: "Siège invalide" }, { status: 400 });

  const total = seats.reduce(
  (sum, s) => sum + seatPrice(s, screening.price, screening.vipPrice), 0);
  try {
    const reservation = await prisma.reservation.create({
      data: {
        userId: user.id,
        screeningId,
        total,
        seats: { create: seats.map((s) => ({ screeningId, seatId: s.id })) },
      },
    });
    return Response.json(reservation, { status: 201 });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
      return Response.json({ error: "Un de ces sièges vient d'être pris" }, { status: 409 });
    throw e;
  }
}