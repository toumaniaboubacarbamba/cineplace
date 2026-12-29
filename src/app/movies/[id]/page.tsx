/* eslint-disable @next/next/no-img-element */
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rate, toggleFavorite, addComment, deleteComment } from "./actions";

type Params = Promise<{ id: string }>;
const tmdbImage = "https://image.tmdb.org/t/p/";
const zone = "Africa/Abidjan";
const dayOf = (d: Date) =>
  d.toLocaleDateString("fr-FR", { timeZone: zone, weekday: "long", day: "numeric", month: "short" });
const card = "rounded-xl border border-line bg-panel";

export default function Page({ params }: { params: Params }) {
  return (
    <main className="w-full pb-12">
      <Suspense fallback={<p className="p-6">Chargement du film…</p>}>
        <Movie params={params} />
      </Suspense>
    </main>
  );
}

async function Movie({ params }: { params: Params }) {
  await connection();
  const { id } = await params;
  const user = await getCurrentUser();
  const movie = await prisma.movie.findUnique({
    where: { id },
    include: {
      screenings: { where: { startsAt: { gte: new Date() } }, include: { room: true }, orderBy: { startsAt: "asc" } },
      ratings: true,
      favorites: true,
      comments: { include: { user: { select: { email: true } } }, orderBy: { createdAt: "desc" } },
    },
  });
  if (!movie) notFound();

  const average = movie.ratings.reduce((sum, r) => sum + r.value, 0) / (movie.ratings.length || 1);
  const mine = movie.ratings.find((r) => r.userId === user?.id)?.value ?? 0;
  const favorite = movie.favorites.some((f) => f.userId === user?.id);
  const days = [...new Set(movie.screenings.map((s) => dayOf(s.startsAt)))];
  const today = dayOf(new Date());
  const { runtime } = movie;

  return (
    <>
      <section className="relative border-b border-line">
        {movie.backdropPath && (
          <img src={`${tmdbImage}w1280${movie.backdropPath}`} alt=""
            className="absolute inset-x-0 top-0 h-80 w-full object-cover opacity-60" />
        )}
        <div className="absolute inset-x-0 top-0 h-80 bg-linear-to-t from-bg to-transparent" />

        <div className="relative mx-auto flex max-w-7xl flex-col gap-8 px-4 pt-36 pb-8 md:flex-row md:items-end">
          
          {movie.posterPath && (
            <img src={`${tmdbImage}w500${movie.posterPath}`} alt={movie.title}
              className="w-48 rounded-xl border border-line shadow-2xl md:w-64" />
          )}
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className="rounded-full bg-line px-4 py-1 text-xs font-semibold">{movie.genres[0]}</span>
              <span className="font-mono text-xs text-muted">
                {runtime ? `${Math.floor(runtime / 60)}h ${String(runtime % 60).padStart(2, "0")} • ` : ""}
                {movie.releaseDate?.getUTCFullYear()}
              </span>
              <span className="text-muted">Réalisé par <b className="text-white">{movie.director ?? "inconnu"}</b></span>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <h1 className="text-4xl font-bold md:text-5xl">{movie.title}</h1>
              <form action={toggleFavorite.bind(null, id)}>
                <button className="rounded-full border border-line bg-panel px-5 py-2 text-sm font-semibold">
                  <span className="text-primary">{favorite ? "♥" : "♡"}</span>{" "}
                  {favorite ? "Dans mes favoris" : "Ajouter aux favoris"}
                </button>
              </form>
            </div>
            <div className="mt-3 flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <form key={n} action={rate.bind(null, id, n)}>
                  <button aria-label={`Noter ${n} sur 5`} title="Donne ta note" className="text-xl text-gold">
                    {n <= (mine || Math.round(average)) ? "★" : "☆"}
                  </button>
                </form>
              ))}
              <span className="ml-2 font-mono">{movie.ratings.length ? `${average.toFixed(1)} / 5` : "Pas encore noté"}</span>
              <span className="text-xs text-muted">({movie.ratings.length} avis){mine ? ` · ta note : ${mine}` : ""}</span>
            </div>
            <p className="mt-4 max-w-2xl text-muted">{movie.overview}</p>
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-7xl gap-8 px-4 pt-10 lg:grid-cols-[3fr_2fr]">
        <section>
          <h2 className="mb-6 text-2xl font-bold">Séances par jour</h2>
          {!days.length && <p className="text-muted">Aucune séance à venir pour ce film.</p>}
          {days.map((day) => (
            <div key={day} className={`${card} mb-6 p-5`}>
              <p className="mb-4 text-sm font-semibold first-letter:uppercase">
                {day === today ? `Aujourd’hui — ${day}` : day}
              </p>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {movie.screenings.filter((s) => dayOf(s.startsAt) === day).map((s) => (
                  <Link key={s.id} href={`/screenings/${s.id}`}
                    className="rounded-lg border border-line bg-bg p-4 hover:border-gold">
                    <span className="font-mono text-lg">
                      {s.startsAt.toLocaleTimeString("fr-FR", { timeZone: zone, hour: "2-digit", minute: "2-digit" })}
                    </span>
                    <span className="block text-xs text-muted">{s.room.name}</span>
                    <span className="mt-1 block font-mono text-xs text-muted">{s.price} FCFA</span>
                    <span className="block font-mono text-xs text-gold">VIP {s.vipPrice} FCFA</span>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </section>

        <section>
          <h2 className="mb-6 text-2xl font-bold">Commentaires</h2>
          <form action={addComment.bind(null, id)} className="mb-4 flex gap-2">
            <input name="text" required maxLength={500} placeholder="Ton avis sur le film"
              className={`${card} min-w-0 flex-1 px-3 py-2 text-sm`} />
            <button className="rounded-lg bg-primary px-4 text-sm font-semibold">Publier</button>
          </form>
          {movie.comments.map((c) => {
            const note = movie.ratings.find((r) => r.userId === c.userId)?.value;
            return (
              <article key={c.id} className={`${card} mb-4 p-4`}>
                <p className="flex justify-between text-xs font-semibold">
                  {c.user.email.split("@")[0]}
                  {note && <span className="font-mono text-gold">{note}.0 ★</span>}
                </p>
                <p className="mt-1 text-sm text-muted">{c.text}</p>
                {(user?.id === c.userId || user?.role === "ADMIN") && (
                  <form action={deleteComment.bind(null, c.id, id)}>
                    <button className="mt-2 text-xs underline">Supprimer</button>
                  </form>
                )}
              </article>
            );
          })}
        </section>
      </div>
    </>
  );
}