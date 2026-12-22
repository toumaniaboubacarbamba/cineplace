import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const genre = p.get("genre");
  const director = p.get("director");
  const year = Number(p.get("year"));

  const movies = await prisma.movie.findMany({
    where: {
      genres: genre ? { has: genre } : undefined,
      director: director ? { contains: director, mode: "insensitive" } : undefined,
      releaseDate: year
        ? { gte: new Date(`${year}-01-01`), lt: new Date(`${year + 1}-01-01`) }
        : undefined,
    },
    orderBy: { releaseDate: "desc" },
  });
  return Response.json(movies);
}