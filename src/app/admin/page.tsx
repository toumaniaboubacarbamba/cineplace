import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { seatPrice } from "@/lib/seat";
import AdminDashboard from "./AdminDashboard";
import type { AdminTab } from "./AdminHeader";

type Search = Promise<{ tab?: string }>;

export default function Page({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-muted">Chargement du back-office…</p>}>
      <AdminLoader searchParams={searchParams} />
    </Suspense>
  );
}

async function AdminLoader({ searchParams }: { searchParams: Search }) {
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
          Ton compte ({user.email}) n’a pas le rôle administrateur pour accéder au pilotage CinéPlace.
        </p>
        <Link href="/" className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white">
          Retour à l’accueil
        </Link>
      </main>
    );
  }

  const { tab } = await searchParams;
  const initialTab: AdminTab =
    tab === "seances" || tab === "salles" || tab === "billetterie" ? tab : "overview";

  const [movies, rooms, screenings, reservations] = await Promise.all([
    prisma.movie.findMany({
      orderBy: { createdAt: "desc" },
      select: { id: true, title: true, posterPath: true, runtime: true },
    }),
    prisma.room.findMany({
      orderBy: { name: "asc" },
      include: { seats: { select: { id: true, row: true, type: true } } },
    }),
    prisma.screening.findMany({
      orderBy: { startsAt: "asc" },
      include: {
        movie: { select: { id: true, title: true, posterPath: true, runtime: true } },
        room: { select: { id: true, name: true, _count: { select: { seats: true } } } },
        reservations: {
          include: {
            seats: { include: { seat: true } },
          },
        },
      },
    }),
    prisma.reservation.findMany({
      orderBy: { createdAt: "desc" },
      take: 40,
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

  const serializedRooms = rooms.map((room) => {
    const vipCount = room.seats.filter((s) => s.type === "VIP").length;
    const duoCount = room.seats.filter((s) => s.type === "DUO").length;
    const pmrCount = room.seats.filter((s) => s.type === "PMR").length;
    const standardCount = room.seats.filter((s) => s.type === "STANDARD").length;
    return {
      id: room.id,
      name: room.name,
      totalSeats: room.seats.length,
      standardCount,
      vipCount,
      duoCount,
      pmrCount,
    };
  });

  const serializedScreenings = screenings.map((s) => {
    const reservedSeats = s.reservations.flatMap((r) => r.seats.map((rs) => rs.seat));
    const revenue = s.reservations.reduce((sum, r) => sum + r.total, 0);
    const vipSeats = reservedSeats.filter((seat) => seat.row === "H" || seat.type === "VIP");
    const vipRevenue = vipSeats.reduce(
      (sum, seat) => sum + seatPrice(seat, s.price, s.vipPrice),
      0,
    );
    return {
      id: s.id,
      movieId: s.movie.id,
      movieTitle: s.movie.title,
      posterPath: s.movie.posterPath,
      runtime: s.movie.runtime,
      roomId: s.room.id,
      roomName: s.room.name,
      roomCapacity: s.room._count.seats,
      startsAt: s.startsAt.toISOString(),
      endsAt: s.endsAt.toISOString(),
      price: s.price,
      vipPrice: s.vipPrice,
      bookedSeats: reservedSeats.length,
      vipSeatsCount: vipSeats.length,
      revenue,
      vipRevenue,
    };
  });

  const serializedReservations = reservations.map((r) => ({
    id: r.id,
    createdAt: r.createdAt.toISOString(),
    scannedAt: r.scannedAt ? r.scannedAt.toISOString() : null,
    userEmail: r.user.email,
    movieTitle: r.screening.movie.title,
    roomName: r.screening.room.name,
    startsAt: r.screening.startsAt.toISOString(),
    endsAt: r.screening.endsAt.toISOString(),
    total: r.total,
    seats: r.seats.map((rs) => ({
      id: rs.seat.id,
      row: rs.seat.row,
      number: rs.seat.number,
      type: rs.seat.type,
    })),
  }));

  return (
    <AdminDashboard
      initialTab={initialTab}
      movies={movies}
      rooms={serializedRooms}
      screenings={serializedScreenings}
      reservations={serializedReservations}
    />
  );
}
