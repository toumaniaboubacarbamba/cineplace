import { Suspense } from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import SeatMap from "./SeatMap";

type Params = Promise<{ id: string }>;

export default function Page({ params }: { params: Params }) {
  return (
    <main className="mx-auto w-full max-w-6xl p-4 text-center">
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
      <h1 className="text-2xl font-bold">{screening.movie.title}</h1>
      <p className="mb-6">
        {screening.room.name},{" "}
        {screening.startsAt.toLocaleString("fr-FR", { timeZone: "Africa/Abidjan" })}
      </p>
      <SeatMap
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