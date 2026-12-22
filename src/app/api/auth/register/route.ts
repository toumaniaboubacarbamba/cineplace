import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth";

const schema = z.object({
  email: z.email(),
  password: z.string().min(8).max(72),
});

export async function POST(req: Request) {
  const body = schema.safeParse(await req.json().catch(() => null));
  if (!body.success)
    return Response.json({ error: "Email ou mot de passe invalide" }, { status: 400 });

  const email = body.data.email.toLowerCase();
  if (await prisma.user.findUnique({ where: { email } }))
    return Response.json({ error: "Email déjà utilisé" }, { status: 409 });

  const user = await prisma.user.create({
    data: { email, password: await bcrypt.hash(body.data.password, 10) },
  });
  await createSession(user.id);
  return Response.json({ id: user.id, email }, { status: 201 });
}