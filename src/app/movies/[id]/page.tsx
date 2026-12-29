/* eslint-disable @next/next/no-img-element */
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import Community from "./Community";

type Params = Promise<{ id: string }>;

export default function Page({ params }: { params: Params }) {
  return (
    <main className="mx-auto w-full max-w-4xl p-4">
      <Suspense fallback={<p>Chargement des avis…</p>}>
  <Community params={params} />
</Suspense>
    </main>
  );
}

async function Movie({ params }: { params: Params }) {
  const { id } = await params;
  const movie = await prisma.movie.findUnique({ where: { id } });
  if (!movie) notFound();

  const screenings = await prisma.screening.findMany({
    where: { movieId: id, startsAt: { gte: new Date() } },
    include: { room: true },
    orderBy: { startsAt: "asc" },
  });

  return (
    <div className="flex flex-col gap-6 sm:flex-row">
      {movie.posterPath && (
        <img src={`https://image.tmdb.org/t/p/w500${movie.posterPath}`} alt={movie.title}
          className="w-64 self-start rounded-xl" />
      )}
      <div>
        <h1 className="text-3xl font-bold">{movie.title}</h1>
        <p className="text-gray-400">
          {[movie.releaseDate?.getUTCFullYear(), movie.runtime && `${movie.runtime} min`,
            movie.genres.join(", ")].filter(Boolean).join(" · ")}
        </p>
        <p className="my-2">Réalisation : {movie.director ?? "inconnue"}</p>
        <p className="mb-6">{movie.overview}</p>

        <h2 className="mb-2 text-xl font-semibold">Séances</h2>
        {!screenings.length && <p>Aucune séance à venir.</p>}
        <div className="flex flex-wrap gap-2">
          {screenings.map((s) => (
            <Link key={s.id} href={`/screenings/${s.id}`}
              className="rounded-lg border border-red-500 px-4 py-2 hover:bg-red-600">
              {s.startsAt.toLocaleString("fr-FR", {
                timeZone: "Africa/Abidjan", weekday: "short", day: "numeric",
                month: "short", hour: "2-digit", minute: "2-digit",
              })}
              <span className="block text-xs">{s.room.name} · {s.price} FCFA</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}   