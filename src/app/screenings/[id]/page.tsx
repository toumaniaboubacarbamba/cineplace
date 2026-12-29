import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import SeatMap from "./SeatMap";

type Params = Promise<{ id: string }>;

export default function Page({ params }: { params: Params }) {
  return (
    <main className="h-screen w-screen overflow-hidden bg-[#050304]">
      <Suspense
        fallback={
          <div className="flex h-full w-full items-center justify-center text-sm text-muted">
            Chargement de la salle 3D…
          </div>
        }
      >
        <Screening params={params} />
      </Suspense>
    </main>
  );
}

async function Screening({ params }: { params: Params }) {
  await connection();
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
    <SeatMap
      movieId={screening.movie.id}
      title={screening.movie.title}
      backdrop={screening.movie.backdropPath}
      roomName={screening.room.name}
      startsAt={screening.startsAt.toISOString()}
      screeningId={id}
      seats={screening.room.seats}
      taken={taken.map((t) => t.seatId)}
      price={screening.price}
      vipPrice={screening.vipPrice}
    />
  );
}
