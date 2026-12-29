"use server";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const back = (msg: string): never => redirect(`/compte?msg=${encodeURIComponent(msg)}`);

export async function updateAccount(form: FormData) {
  const session = await getCurrentUser();
  if (!session) redirect("/login");
  const user = await prisma.user.findUniqueOrThrow({ where: { id: session.id } });

  if (!(await bcrypt.compare(String(form.get("current")), user.password)))
    back("Mot de passe actuel incorrect");

  const email = z.email().safeParse(String(form.get("email")).toLowerCase());
  if (!email.success) back("Email invalide");

  const password = String(form.get("password") ?? "");
  if (password && (password.length < 8 || password.length > 72))
    back("Le nouveau mot de passe doit faire 8 à 72 caractères");

  const other = await prisma.user.findUnique({ where: { email: email.data! } });
  if (other && other.id !== user.id) back("Email déjà utilisé");

  await prisma.user.update({
    where: { id: user.id },
    data: {
      email: email.data,
      password: password ? await bcrypt.hash(password, 10) : undefined,
    },
  });
  back("Compte mis à jour");
}

export async function logout() {
  (await cookies()).delete("session");
  redirect("/");
}