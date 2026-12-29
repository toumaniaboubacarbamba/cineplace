/* eslint-disable @next/next/no-img-element */
import { Suspense } from "react";
import Link from "next/link";
import { prisma } from "@/lib/prisma";

type Search = Promise<{ genre?: string; director?: string; year?: string }>;
const img = (path: string | null, size: string) =>
  path ? `https://image.tmdb.org/t/p/${size}${path}` : undefined;
const button = "rounded-lg bg-primary px-5 py-2 font-semibold";

export default function Home({ searchParams }: { searchParams: Search }) {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 pb-12">
      <Suspense fallback={<p className="py-8">Chargement…</p>}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Content({ searchParams }: { searchParams: Search }) {
  const { genre, director, year } = await searchParams;
  const all = await prisma.movie.findMany({
    orderBy: { releaseDate: "desc" },
    include: {
      screenings: { where: { startsAt: { gte: new Date() } }, orderBy: { startsAt: "asc" } },
    },
  });

  const hero = all.find((m) => m.screenings.length) ?? all[0];
  const movies = all.filter((m) =>
    (!genre || m.genres.includes(genre)) &&
    (!director || m.director === director) &&
    (!year || String(m.releaseDate?.getUTCFullYear()) === year));

  const filters = [
    ["genre", "Tous les genres", genre, all.flatMap((m) => m.genres)],
    ["director", "Tous les réalisateurs", director, all.flatMap((m) => m.director ?? [])],
    ["year", "Toutes les années", year, all.flatMap((m) => String(m.releaseDate?.getUTCFullYear() ?? ""))],
  ] as const;

  return (
    <>
      {hero && (
        <section className="relative my-6 flex min-h-[420px] items-end overflow-hidden rounded-xl border border-line">
          <img src={img(hero.backdropPath, "w1280")} alt="" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-bg via-bg/80 to-transparent" />
          <div className="relative max-w-xl p-6 sm:p-10">
            <h1 className="text-4xl font-bold sm:text-5xl">{hero.title}</h1>
            <p className="my-4 line-clamp-3 text-muted">{hero.overview}</p>
            <div className="flex gap-3">
              {hero.screenings[0] && (
                <Link href={`/screenings/${hero.screenings[0].id}`} className={button}>Réserver</Link>
              )}
              <Link href={`/movies/${hero.id}`} className="rounded-lg border border-line bg-panel px-5 py-2">
                Voir la fiche
              </Link>
            </div>
          </div>
        </section>
      )}

      <div className="my-6 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-3xl font-bold">À l’affiche</h2>
        <form key={`${genre}-${director}-${year}`} className="flex flex-wrap gap-2 text-sm">
          {filters.map(([name, label, value, options]) => (
            <select key={name} name={name} defaultValue={value ?? ""}
              className="rounded-full border border-line bg-panel px-4 py-2">
              <option value="">{label}</option>
              {[...new Set(options)].filter(Boolean).map((o) => <option key={o}>{o}</option>)}
            </select>
          ))}
          <button className="rounded-full bg-primary px-4">Filtrer</button>
          <Link href="/" className="self-center text-muted underline">Effacer</Link>
        </form>
      </div>

      {!movies.length && <p>Aucun film ne correspond. Efface les filtres pour tout revoir.</p>}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {movies.map((m) => (
          <article key={m.id} className="flex flex-col overflow-hidden rounded-lg border border-line bg-panel">
            <Link href={`/movies/${m.id}`}>
              <img src={img(m.posterPath, "w500")} alt={m.title} className="aspect-[2/3] w-full object-cover" />
            </Link>
            <div className="flex flex-1 flex-col p-3">
              <h3 className="font-semibold">{m.title}</h3>
              <p className="mb-3 text-xs text-muted">
                {m.genres[0]}, {m.releaseDate?.getUTCFullYear()}, {m.director}
              </p>
              <div className="mt-auto flex items-center justify-between">
                <span className="font-mono text-xs">
                  {m.screenings[0] ? `${m.screenings[0].price} FCFA` : "Bientôt"}
                </span>
                <Link href={`/movies/${m.id}`} className="rounded-md bg-primary px-3 py-1 text-sm">
                  {m.screenings[0] ? "Réserver" : "Voir"}
                </Link>
              </div>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}