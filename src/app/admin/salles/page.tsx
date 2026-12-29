import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import RoomPlanEditor from "./RoomPlanEditor";

type Search = Promise<{ room?: string }>;

export default function Page({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-muted">Chargement du plan de salle…</p>}>
      <RoomPlanLoader searchParams={searchParams} />
    </Suspense>
  );
}

async function RoomPlanLoader({ searchParams }: { searchParams: Search }) {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  if (user.role !== "ADMIN") {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
        <span className="rounded-full border border-primary/40 bg-primary/10 px-4 py-1 text-xs font-semibold text-red-200">
          Accès restreint
        </span>
        <h1 className="font-display text-3xl font-bold">Back-office réservé</h1>
        <p className="text-sm text-muted">
          Ton compte ({user.email}) n’a pas le rôle administrateur.
        </p>
        <Link href="/" className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white">
          Retour à l’accueil
        </Link>
      </main>
    );
  }

  const { room: initialRoomId } = await searchParams;
  const rooms = await prisma.room.findMany({
    orderBy: { name: "asc" },
    include: {
      seats: {
        orderBy: [{ row: "asc" }, { number: "asc" }],
        select: { id: true, row: true, number: true, type: true },
      },
    },
  });

  return <RoomPlanEditor rooms={rooms} initialRoomId={initialRoomId} />;
}
