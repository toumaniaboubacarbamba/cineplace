import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import TicketScanner from "./TicketScanner";

export default function Page() {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-muted">Chargement du contrôle des billets…</p>}>
      <ScanLoader />
    </Suspense>
  );
}

async function ScanLoader() {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  if (user.role !== "ADMIN") {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <span className="rounded-full border border-primary/40 bg-primary/10 px-4 py-1 text-xs font-semibold text-red-200">
          Accès restreint
        </span>
        <h1 className="font-display text-3xl font-bold">Back-office réservé</h1>
        <p className="text-sm text-muted">
          Ton compte ({user.email}) n’a pas le rôle administrateur.
        </p>
        <Link href="/" className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white">
          Retour à l’accueil
        </Link>
      </main>
    );
  }

  const [screenings, reservations] = await Promise.all([
    prisma.screening.findMany({
      orderBy: { startsAt: "desc" },
      take: 30,
      include: {
        movie: { select: { title: true } },
        room: { select: { name: true } },
      },
    }),
    prisma.reservation.findMany({
      orderBy: [{ scannedAt: "desc" }, { createdAt: "desc" }],
      take: 100,
      include: {
        user: { select: { email: true } },
        screening: {
          include: {
            movie: { select: { title: true } },
            room: { select: { name: true } },
          },
        },
        seats: { include: { seat: true } },
      },
    }),
  ]);

  const serializedScreenings = screenings.map((s) => ({
    id: s.id,
    movieTitle: s.movie.title,
    roomName: s.room.name,
    startsAt: s.startsAt.toISOString(),
    endsAt: s.endsAt.toISOString(),
  }));

  const serializedReservations = reservations.map((r) => ({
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
    seats: r.seats.map((rs) => ({
      id: rs.seat.id,
      row: rs.seat.row,
      number: rs.seat.number,
      type: rs.seat.type,
    })),
  }));

  return (
    <TicketScanner
      screenings={serializedScreenings}
      initialReservations={serializedReservations}
    />
  );
}
