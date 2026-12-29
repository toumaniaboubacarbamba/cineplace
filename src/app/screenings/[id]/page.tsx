import { Suspense } from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import SeatMap from "./SeatMap";

type Params = Promise<{ id: string, }>;

export default function Page({ params }: { params: Params }) {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6">
      <Suspense fallback={<p>Chargement de la salle…</p>}>
        <Screening params={params} />
      </Suspense>
    </main>
  );
}

async function Screening({ params }: { params: Params }) {
  const { id } = await params;
  const screening = await prisma.screening.findUnique({
    where: { id },
    include: {
      movie: true,
      room: { include: { seats: { orderBy: [{ row: "asc" }, { number: "asc" }] } } },
    },
  });
  if (!screening) notFound();

  const taken = await prisma.reservedSeat.findMany({ where: { screeningId: id } });

  return (
    <>
      <div className="mb-4 border-b border-line pb-3">
  <h1 className="text-2xl font-bold">{screening.movie.title} : choix du siège</h1>
  <p className="font-mono text-sm text-muted">
    {screening.startsAt.toLocaleString("fr-FR", {
      timeZone: "Africa/Abidjan", weekday: "long", day: "numeric",
      month: "short", hour: "2-digit", minute: "2-digit",
    })} · {screening.room.name}
  </p>
</div>
      <SeatMap
        backdrop={screening.movie.backdropPath}
        title={screening.movie.title}
        screeningId={id}
        seats={screening.room.seats}
        taken={taken.map((t) => t.seatId)}
        price={screening.price}
        vipPrice={screening.vipPrice}
      />
    </>
  );
}