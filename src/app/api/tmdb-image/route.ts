export async function GET(req: Request) {
  const path = new URL(req.url).searchParams.get("path")?.trim() ?? "";
  if (!/^\/[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp)$/i.test(path)) {
    return Response.json({ error: "Chemin image invalide" }, { status: 400 });
  }

  const upstream = await fetch(`https://image.tmdb.org/t/p/w1280${path}`);
  if (!upstream.ok) {
    return new Response("Image introuvable", { status: upstream.status });
  }

  return new Response(upstream.body, {
    headers: {
      "Content-Type": upstream.headers.get("content-type") ?? "image/jpeg",
      "Cache-Control": "public, max-age=86400",
    },
  });
}
