/* eslint-disable @next/next/no-img-element */
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import Filters from "./Filters";

type Search = Promise<{ genre?: string; director?: string; year?: string }>;
const img = (path: string | null, size: string) =>
  path ? `https://image.tmdb.org/t/p/${size}${path}` : undefined;
const fcfa = (n: number) => `${n.toLocaleString("fr-FR")} FCFA`;
const time = (d: Date) =>
  d.toLocaleTimeString("fr-FR", { timeZone: "Africa/Abidjan", hour: "2-digit", minute: "2-digit" });
const duration = (min: number | null) =>
  min ? `${Math.floor(min / 60)}h ${String(min % 60).padStart(2, "0")}` : null;
const unique = (list: string[]) => [...new Set(list)].filter(Boolean).sort();

export default function Home({ searchParams }: { searchParams: Search }) {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 pb-8">
      <Suspense fallback={<p className="py-8">Chargement…</p>}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Content({ searchParams }: { searchParams: Search }) {
  await connection();
  const { genre, director, year } = await searchParams;
  const all = await prisma.movie.findMany({
    orderBy: { releaseDate: "desc" },
    include: {
      screenings: { where: { startsAt: { gte: new Date() } }, include: { room: true }, orderBy: { startsAt: "asc" } },
    },
  });

  const playing = all.filter((m) => m.screenings.length);
  const hero = playing[0] ?? all[0];
  const movies = all.filter((m) =>
    (!genre || m.genres.includes(genre)) &&
    (!director || m.director === director) &&
    (!year || String(m.releaseDate?.getUTCFullYear()) === year));

  // genre le plus présent parmi les films programmés
  const genres = playing.flatMap((m) => m.genres);
  const count = (g: string) => genres.filter((x) => x === g).length;
  const topGenre = [...new Set(genres)].sort((a, b) => count(b) - count(a))[0];
  const spotlight = playing.filter((m) => m.genres.includes(topGenre)).slice(0, 3);

  const first = hero?.screenings[0];

  return (
    <>
      {hero && (
        <section className="grid items-center gap-6 border-b border-line py-6 lg:grid-cols-2 lg:gap-8 lg:py-8">
          <div>
            <div className="mb-4 flex flex-wrap items-center gap-3 text-xs">
              <span className="rounded-full bg-primary/20 px-3 py-1 font-semibold">
                Film vedette{first ? ` • ${first.room.name}` : ""}
              </span>
              <span className="font-mono text-muted">
                {[hero.releaseDate?.getUTCFullYear(), duration(hero.runtime), hero.director]
                  .filter(Boolean)
                  .join(" • ")}
              </span>
            </div>
            <h1 className="text-3xl font-bold sm:text-4xl md:text-5xl">{hero.title}</h1>
            <p className="my-4 line-clamp-3 max-w-xl text-sm text-muted sm:my-5 sm:text-base">{hero.overview}</p>
            <div className="flex flex-wrap items-center gap-3 text-sm font-semibold">
              {first && (
                <Link href={`/screenings/${first.id}`} className="rounded-lg bg-primary px-6 py-3">
                  🎟 Réserver
                </Link>
              )}
              <Link href={`/movies/${hero.id}`} className="rounded-lg border border-line bg-panel px-5 py-3">
                ⓘ Voir la fiche
              </Link>
              {first && <span className="font-mono text-xs text-muted">Dès {fcfa(first.price)}</span>}
            </div>
          </div>
          {hero.backdropPath && (
            <img src={img(hero.backdropPath, "w1280")} alt=""
              className="order-first aspect-video w-full rounded-xl border border-line object-cover lg:order-last" />
          )}
        </section>
      )}

      <div id="affiche" className="my-6 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <h2 className="text-2xl font-bold sm:text-3xl">
          À l’affiche{" "}
          <span className="ml-2 font-mono text-xs text-muted">
            {movies.length} {movies.length > 1 ? "films" : "film"}
          </span>
        </h2>
        <Filters filters={[
          { name: "genre", label: "Tous les genres", options: unique(all.flatMap((m) => m.genres)) },
          { name: "director", label: "Tous les réalisateurs", options: unique(all.map((m) => m.director ?? "")) },
          { name: "year", label: "Toutes les années", options: unique(all.map((m) => String(m.releaseDate?.getUTCFullYear() ?? ""))) },
        ]} />
      </div>

      {!movies.length && <p className="text-muted">Aucun film ne correspond à ces filtres.</p>}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {movies.map((m) => (
          <article key={m.id} className="flex flex-col overflow-hidden rounded-xl border border-line bg-panel">
            <Link href={`/movies/${m.id}`}>
              <img src={img(m.posterPath, "w500")} alt={m.title} className="aspect-3/4 w-full object-cover" />
            </Link>
            <div className="flex flex-1 flex-col justify-between p-3 sm:p-4">
              <div>
                <h3 className="truncate text-sm font-semibold sm:text-base">{m.title}</h3>
                <p className="truncate text-xs text-muted">
                  {[m.genres[0], m.releaseDate?.getUTCFullYear(), m.director].filter(Boolean).join(" • ")}
                </p>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2 sm:mt-4">
                <span className="whitespace-nowrap font-mono text-[11px] sm:text-xs">
                  {m.screenings[0] ? fcfa(m.screenings[0].price) : "Bientôt"}
                </span>
                <Link href={`/movies/${m.id}`}
                  className="shrink-0 rounded-md bg-primary px-2.5 py-1 text-xs font-semibold sm:px-3">
                  {m.screenings[0] ? "Réserver" : "Voir"}
                </Link>
              </div>
            </div>
          </article>
        ))}
      </div>

      {!!spotlight.length && (
        <section className="mt-10">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <h2 className="text-xl font-bold">{topGenre} & grands spectacles</h2>
            <p className="text-xs text-muted">Prochaines séances à Abidjan</p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {spotlight.map((m) => (
              <Link key={m.id} href={`/movies/${m.id}`}
                className="flex gap-3 rounded-xl border border-line bg-panel p-3 hover:border-primary">
                <img src={img(m.posterPath, "w185")} alt="" className="h-20 w-16 shrink-0 rounded-md object-cover" />
                <div className="min-w-0 self-center">
                  <p className="truncate text-sm font-semibold">{m.title}</p>
                  <p className="truncate text-xs text-muted">
                    {m.screenings[0].room.name} • {m.screenings.slice(0, 3).map((s) => time(s.startsAt)).join(" • ")}
                  </p>
                  <p className="font-mono text-xs text-gold">
                    Standard {fcfa(m.screenings[0].price)} / VIP {fcfa(m.screenings[0].vipPrice)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <footer className="mt-12 flex flex-wrap justify-between gap-2 border-t border-line pt-4 text-xs text-muted">
        <span>CinéPlace Abidjan</span>
        <span className="font-mono">Standard 3 000 FCFA • VIP 5 000 FCFA</span>
      </footer>
    </>
  );
}