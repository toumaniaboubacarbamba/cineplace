import { getCurrentUser } from "@/lib/auth";
import { tmdb } from "@/lib/tmdb";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (user?.role !== "ADMIN")
    return Response.json({ error: "Accès refusé" }, { status: 403 });

  const q = new URL(req.url).searchParams.get("q");
  if (!q) return Response.json({ error: "Paramètre q manquant" }, { status: 400 });

  const data = await tmdb(`/search/movie?language=fr-FR&query=${encodeURIComponent(q)}`);
  return Response.json(
    data.results.map((m: { id: number; title: string; release_date: string }) => ({
      tmdbId: m.id,
      title: m.title,
      date: m.release_date,
    })),
  );
}