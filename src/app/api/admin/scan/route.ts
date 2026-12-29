import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  code: z.string().trim().min(4).max(128),
  screeningId: z.string().optional(),
  confirm: z.boolean().optional(),
});

function formatReservation(r: {
  id: string;
  total: number;
  scannedAt: Date | null;
  createdAt: Date;
  user: { email: string };
  screening: {
    id: string;
    startsAt: Date;
    endsAt: Date;
    movie: { title: string };
    room: { name: string };
  };
  seats: { seat: { id: string; row: string; number: number; type: "STANDARD" | "VIP" | "SOLO" | "DUO" | "PMR" } }[];
}) {
  return {
    id: r.id,
    ref: `CP-${r.id.slice(-8).toUpperCase()}`,
    userEmail: r.user.email,
    screeningId: r.screening.id,
    movieTitle: r.screening.movie.title,
    roomName: r.screening.room.name,
    startsAt: r.screening.startsAt.toISOString(),
    endsAt: r.screening.endsAt.toISOString(),
    total: r.total,
    scannedAt: r.scannedAt ? r.scannedAt.toISOString() : null,
    createdAt: r.createdAt.toISOString(),
    seats: r.seats.map((rs) => rs.seat),
  };
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (user?.role !== "ADMIN") {
    return Response.json({ error: "Accès refusé" }, { status: 403 });
  }

  const body = schema.safeParse(await req.json().catch(() => null));
  if (!body.success) {
    return Response.json({ status: "invalid", error: "Code billet invalide" }, { status: 400 });
  }

  const raw = body.data.code.trim();
  const normalized = raw.replace(/^#/, "").replace(/^CP-/i, "").trim();

  const include = {
    user: { select: { email: true } },
    screening: {
      include: {
        movie: { select: { title: true } },
        room: { select: { name: true } },
      },
    },
    seats: { include: { seat: true } },
  } as const;

  let reservation = await prisma.reservation.findUnique({
    where: { id: raw },
    include,
  });

  if (!reservation && normalized.length >= 6) {
    const matches = await prisma.reservation.findMany({
      where: { id: { endsWith: normalized, mode: "insensitive" } },
      include,
      take: 2,
    });
    if (matches.length === 1) {
      reservation = matches[0];
    } else if (matches.length > 1) {
      return Response.json(
        { status: "ambiguous", error: "Plusieurs billets correspondent, scanne le QR code complet." },
        { status: 400 },
      );
    }
  }

  if (!reservation) {
    return Response.json(
      { status: "not_found", error: "Billet introuvable dans la billetterie." },
      { status: 404 },
    );
  }

  if (body.data.screeningId && body.data.screeningId !== "all" && reservation.screeningId !== body.data.screeningId) {
    return Response.json(
      {
        status: "wrong_screening",
        error: `Ce billet concerne « ${reservation.screening.movie.title} » (${reservation.screening.room.name}).`,
        reservation: formatReservation(reservation),
      },
      { status: 409 },
    );
  }

  if (reservation.scannedAt) {
    return Response.json(
      {
        status: "duplicate",
        error: "Ce billet a déjà été scanné.",
        reservation: formatReservation(reservation),
      },
      { status: 409 },
    );
  }

  if (body.data.confirm) {
    const now = new Date();
    const { count } = await prisma.reservation.updateMany({
      where: { id: reservation.id, scannedAt: null },
      data: { scannedAt: now },
    });
    if (!count) {
      const fresh = await prisma.reservation.findUnique({ where: { id: reservation.id }, include });
      return Response.json(
        {
          status: "duplicate",
          error: "Ce billet vient déjà d'être scanné.",
          reservation: fresh ? formatReservation(fresh) : formatReservation(reservation),
        },
        { status: 409 },
      );
    }
    return Response.json({
      status: "confirmed",
      reservation: formatReservation({ ...reservation, scannedAt: now }),
    });
  }

  return Response.json({
    status: "valid",
    reservation: formatReservation(reservation),
  });
}
