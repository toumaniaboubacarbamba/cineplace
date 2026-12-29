/* eslint-disable @next/next/no-img-element */
import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { seatLabel } from "@/lib/seat";
import { toggleFavorite } from "../movies/[id]/actions";
import { updateAccount, logout } from "./actions";

type Search = Promise<{ msg?: string }>;
const image = "https://image.tmdb.org/t/p/";
const card = "rounded-xl border border-line bg-panel";
const field = "mt-1 mb-4 w-full rounded-lg border border-line bg-bg px-3 py-2 text-sm";

export default function Page({ searchParams }: { searchParams: Search }) {
  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8">
      <Suspense fallback={<p>Chargement…</p>}>
        <Account searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Account({ searchParams }: { searchParams: Search }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { msg } = await searchParams;

  const [favorites, reservations] = await Promise.all([
    prisma.favorite.findMany({ where: { userId: user.id }, include: { movie: true } }),
    prisma.reservation.findMany({
      where: { userId: user.id },
      include: {
        screening: { include: { movie: true, room: true } },
        seats: { include: { seat: true } },
      },
      orderBy: { screening: { startsAt: "desc" } },
    }),
  ]);
  const now = new Date();

  return (
    <>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Mon compte</h1>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {user.role === "ADMIN" && (
            <Link
              href="/admin"
              className="rounded-lg border border-gold/50 bg-gold/10 px-4 py-2 font-semibold text-gold transition-colors hover:bg-gold/20"
            >
              Back-office
            </Link>
          )}
          <form action={logout} className="flex items-center gap-3">
            <span className="text-muted">{user.email}</span>
            <button className="rounded-lg border border-line bg-panel px-4 py-2">Se déconnecter</button>
          </form>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[2fr_1fr]">
        <div>
          <h2 className="mb-4 text-xl font-bold">Mes réservations</h2>
          {!reservations.length && <p className="text-muted">Aucune réservation pour le moment.</p>}
          {reservations.map((r) => (
            <article key={r.id} className={`${card} mb-3 flex flex-wrap items-center gap-4 p-4`}>
              <img src={`${image}w185${r.screening.movie.posterPath}`} alt=""
                className="h-20 w-14 rounded-md object-cover" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{r.screening.movie.title}</p>
                <p className="font-mono text-xs text-muted">
                  {r.screening.startsAt.toLocaleString("fr-FR", {
                    timeZone: "Africa/Abidjan", dateStyle: "medium", timeStyle: "short",
                  })} • {r.screening.room.name}
                </p>
                <p className="font-mono text-xs text-gold">
                  {r.seats.map((s) => seatLabel(s.seat)).join(", ")} • {r.total.toLocaleString("fr-FR")} FCFA
                </p>
              </div>
              {r.screening.endsAt < now ? (
                <span className="rounded-full bg-line px-3 py-1 text-xs text-muted">Séance passée</span>
              ) : (
                <div className="flex items-center gap-2">
                  <a
                    href={`/api/reservations/${r.id}/pdf`}
                    download={`billet-CP-${r.id.slice(-8).toUpperCase()}.pdf`}
                    className="rounded-lg border border-line bg-bg px-3 py-2 text-xs font-semibold transition-colors hover:border-muted/60"
                  >
                    PDF
                  </a>
                  <Link href={`/billet/${r.id}`} className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold">
                    Voir le billet
                  </Link>
                </div>
              )}
            </article>
          ))}

          <h2 className="mt-8 mb-4 text-xl font-bold">Mes films favoris</h2>
          {!favorites.length && <p className="text-muted">Ajoute un favori depuis la fiche d’un film.</p>}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            {favorites.map((f) => (
              <article key={f.movieId} className={`${card} overflow-hidden`}>
                <Link href={`/movies/${f.movieId}`}>
                  <img src={`${image}w500${f.movie.backdropPath ?? f.movie.posterPath}`} alt=""
                    className="aspect-4/3 w-full object-cover" />
                </Link>
                <form action={toggleFavorite.bind(null, f.movieId)} className="flex justify-between gap-2 p-3">
                  <span className="truncate text-sm font-semibold">{f.movie.title}</span>
                  <button aria-label="Retirer des favoris" className="text-primary">♥</button>
                </form>
              </article>
            ))}
          </div>
        </div>

        <form action={updateAccount} className={`${card} h-max p-5 text-xs font-semibold`}>
          <h2 className="mb-4 text-xl font-bold">Email et mot de passe</h2>
          {msg && <p className="mb-3 text-gold">{msg}</p>}
          <label>Adresse email
            <input name="email" type="email" defaultValue={user.email} required className={field} />
          </label>
          <label>Nouveau mot de passe
            <input name="password" type="password" placeholder="Facultatif" className={field} />
          </label>
          <label>Mot de passe actuel
            <input name="current" type="password" required className={field} />
          </label>
          <button className="w-full rounded-lg bg-primary py-2 text-sm">Mettre à jour</button>
        </form>
      </div>
    </>
  );
}