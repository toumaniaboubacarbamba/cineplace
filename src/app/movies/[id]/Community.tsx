import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { rate, toggleFavorite, addComment, deleteComment } from "./actions";

export default async function Community({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  const [ratings, comments, favorite] = await Promise.all([
    prisma.rating.findMany({ where: { movieId: id } }),
    prisma.comment.findMany({
      where: { movieId: id },
      include: { user: { select: { email: true } } },
      orderBy: { createdAt: "desc" },
    }),
    user
      ? prisma.favorite.findUnique({ where: { userId_movieId: { userId: user.id, movieId: id } } })
      : null,
  ]);
  const average = ratings.reduce((sum, r) => sum + r.value, 0) / (ratings.length || 1);
  const mine = ratings.find((r) => r.userId === user?.id)?.value ?? 0;

  return (
    <section className="mt-8 border-t border-white/10 pt-6">
      <p className="mb-2">
        {ratings.length ? `Note du public : ${average.toFixed(1)} / 5 (${ratings.length} avis)` : "Pas encore de note"}
      </p>
      <div className="mb-4 flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <form key={n} action={rate.bind(null, id, n)}>
            <button aria-label={`Noter ${n} sur 5`} className="text-3xl text-amber-400">
              {n <= mine ? "★" : "☆"}
            </button>
          </form>
        ))}
        <form action={toggleFavorite.bind(null, id)} className="ml-4">
          <button className="rounded border px-3 py-1">
            {favorite ? "♥ Dans mes favoris" : "♡ Ajouter aux favoris"}
          </button>
        </form>
      </div>

      <h2 className="mb-2 text-xl font-semibold">Commentaires</h2>
      <form action={addComment.bind(null, id)} className="mb-4 flex gap-2">
        <input name="text" required maxLength={500} placeholder="Ton avis sur le film"
          className="flex-1 rounded border border-white/20 bg-neutral-900 p-2 text-white" />
        <button className="rounded bg-red-600 px-4 text-white">Publier</button>
      </form>
      {comments.map((c) => (
        <div key={c.id} className="mb-3 rounded bg-white/5 p-3">
          <p className="text-sm text-gray-400">{c.user.email.split("@")[0]}</p>
          <p>{c.text}</p>
          {(user?.id === c.userId || user?.role === "ADMIN") && (
            <form action={deleteComment.bind(null, c.id, id)}>
              <button className="text-sm underline">Supprimer</button>
            </form>
          )}
        </div>
      ))}
    </section>
  );
}