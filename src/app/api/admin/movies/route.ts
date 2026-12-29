import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { tmdb } from "@/lib/tmdb";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (user?.role !== "ADMIN")
    return Response.json({ error: "Accès refusé" }, { status: 403 });

  const { tmdbId } = await req.json().catch(() => ({}));
  if (!Number.isInteger(tmdbId))
    return Response.json({ error: "tmdbId invalide" }, { status: 400 });

  const m = await tmdb(`/movie/${tmdbId}?language=fr-FR&append_to_response=credits`);
  const data = {
    backdropPath: m.backdrop_path,
    title: m.title,
    overview: m.overview,
    posterPath: m.poster_path,
    releaseDate: m.release_date ? new Date(m.release_date) : null,
    runtime: m.runtime,
    director:
      m.credits.crew.find((c: { job: string }) => c.job === "Director")?.name ?? null,
    genres: m.genres.map((g: { name: string }) => g.name),
  };

  const movie = await prisma.movie.upsert({
    where: { tmdbId },
    update: data,
    create: { tmdbId, ...data },
  });
  return Response.json(movie, { status: 201 });
}