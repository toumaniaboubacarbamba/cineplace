import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { seatLabel } from "@/lib/seat";
import { updateAccount, logout } from "./actions";

type Search = Promise<{ msg?: string }>;

export default function Page({ searchParams }: { searchParams: Search }) {
  return (
    <main className="mx-auto w-full max-w-3xl p-4">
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
      orderBy: { createdAt: "desc" },
    }),
  ]);
  const field = "rounded border border-white/20 bg-neutral-900 p-2 text-white";

  return (
    <div className="flex flex-col gap-8">
      <div className="flex justify-between">
        <h1 className="text-3xl font-bold">Mon compte</h1>
        <form action={logout}>
          <button className="rounded border px-3 py-1">Se déconnecter</button>
        </form>
      </div>

      <section>
        <h2 className="mb-2 text-xl font-semibold">Mes réservations</h2>
        {!reservations.length && <p>Aucune réservation.</p>}
        {reservations.map((r) => (
          <div key={r.id} className="mb-2 rounded bg-white/5 p-3">
            <p className="font-semibold">{r.screening.movie.title}</p>
            <p>
              {r.screening.startsAt.toLocaleString("fr-FR", { timeZone: "Africa/Abidjan" })} ·{" "}
              {r.screening.room.name}
            </p>
            <p>{r.seats.map((s) => seatLabel(s.seat)).join(", ")} · {r.total} FCFA</p>
          </div>
        ))}
      </section>

      <section>
        <h2 className="mb-2 text-xl font-semibold">Mes favoris</h2>
        {!favorites.length && <p>Aucun favori.</p>}
        {favorites.map((f) => (
          <Link key={f.movieId} href={`/movies/${f.movieId}`} className="block underline">
            {f.movie.title}
          </Link>
        ))}
      </section>

      <form action={updateAccount} className="flex max-w-sm flex-col gap-2">
        <h2 className="text-xl font-semibold">Email et mot de passe</h2>
        {msg && <p className="text-amber-400">{msg}</p>}
        <input name="email" type="email" defaultValue={user.email} required className={field} />
        <input name="password" type="password" placeholder="Nouveau mot de passe (facultatif)" className={field} />
        <input name="current" type="password" placeholder="Mot de passe actuel" required className={field} />
        <button className="rounded bg-red-600 p-2 text-white">Enregistrer</button>
      </form>
    </div>
  );
}