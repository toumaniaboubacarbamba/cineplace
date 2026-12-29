import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  seats: z
    .array(
      z.object({
        id: z.string(),
        type: z.enum(["STANDARD", "VIP", "SOLO", "DUO", "PMR"]),
      }),
    )
    .min(1),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (user?.role !== "ADMIN") {
    return Response.json({ error: "Accès refusé" }, { status: 403 });
  }

  const { id: roomId } = await context.params;
  const room = await prisma.room.findUnique({ where: { id: roomId } });
  if (!room) {
    return Response.json({ error: "Salle introuvable" }, { status: 404 });
  }

  const body = schema.safeParse(await req.json().catch(() => null));
  if (!body.success) {
    return Response.json({ error: "Données invalides" }, { status: 400 });
  }

  const ids = body.data.seats.map((s) => s.id);
  const existing = await prisma.seat.findMany({
    where: { roomId, id: { in: ids } },
    select: { id: true },
  });
  if (existing.length !== ids.length) {
    return Response.json({ error: "Siège invalide pour cette salle" }, { status: 400 });
  }

  await prisma.$transaction(
    body.data.seats.map((s) =>
      prisma.seat.update({
        where: { id: s.id },
        data: { type: s.type },
      }),
    ),
  );

  return Response.json({ ok: true, updated: body.data.seats.length });
}
