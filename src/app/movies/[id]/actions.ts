"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function rate(movieId: string, value: number) {
  const { id: userId } = await requireUser();
  if (![1, 2, 3, 4, 5].includes(value)) return;
  await prisma.rating.upsert({
    where: { userId_movieId: { userId, movieId } },
    update: { value },
    create: { userId, movieId, value },
  });
  revalidatePath(`/movies/${movieId}`);
}

export async function toggleFavorite(movieId: string) {
  const { id: userId } = await requireUser();
  const { count } = await prisma.favorite.deleteMany({ where: { userId, movieId } });
  if (!count) await prisma.favorite.create({ data: { userId, movieId } });
  revalidatePath(`/movies/${movieId}`);
}

export async function addComment(movieId: string, form: FormData) {
  const { id: userId } = await requireUser();
  const text = String(form.get("text") ?? "").trim().slice(0, 500);
  if (!text) return;
  await prisma.comment.create({ data: { userId, movieId, text } });
  revalidatePath(`/movies/${movieId}`);
}

export async function deleteComment(id: string, movieId: string) {
  const user = await requireUser();
  await prisma.comment.deleteMany({
    where: { id, userId: user.role === "ADMIN" ? undefined : user.id },
  });
  revalidatePath(`/movies/${movieId}`);
}