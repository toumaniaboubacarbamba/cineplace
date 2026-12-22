import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth";

export async function POST(req: Request) {
  const { email, password } = await req.json().catch(() => ({}));
  const user =
    typeof email === "string"
      ? await prisma.user.findUnique({ where: { email: email.toLowerCase() } })
      : null;

  if (!user || typeof password !== "string" || !(await bcrypt.compare(password, user.password)))
    return Response.json({ error: "Identifiants incorrects" }, { status: 401 });

  await createSession(user.id);
  return Response.json({ id: user.id, email: user.email, role: user.role });
}