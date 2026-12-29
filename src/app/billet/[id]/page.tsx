/* eslint-disable @next/next/no-img-element */
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import QRCode from "qrcode";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { seatLabel } from "@/lib/seat";

type Params = Promise<{ id: string }>;

export default function Page({ params }: { params: Params }) {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10 text-center">
      <Suspense fallback={<p>Préparation du billet…</p>}>
        <Ticket params={params} />
      </Suspense>
    </main>
  );
}

async function Ticket({ params }: { params: Params }) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  const r = await prisma.reservation.findUnique({
    where: { id },
    include: {
      screening: { include: { movie: true, room: true } },
      seats: { include: { seat: true } },
    },
  });
  if (!r || (r.userId !== user.id && user.role !== "ADMIN")) notFound();

  const qr = await QRCode.toDataURL(r.id, { margin: 2, width: 240 });
  const info = [
    ["Date & heure", r.screening.startsAt.toLocaleString("fr-FR", {
      timeZone: "Africa/Abidjan", dateStyle: "medium", timeStyle: "short" })],
    ["Salle", r.screening.room.name],
    ["Places", r.seats.map((s) => seatLabel(s.seat) + (s.seat.row === "H" ? " (VIP)" : "")).join(", ")],
    ["Total payé", `${r.total.toLocaleString("fr-FR")} FCFA`],
  ];

  return (
    <>
      <span className="rounded-full bg-gold/15 px-4 py-1 text-xs font-semibold text-gold">
        Réservation confirmée
      </span>
      <h1 className="mt-3 mb-6 text-3xl font-bold">Votre billet CinéPlace</h1>

      <div className="flex flex-col overflow-hidden rounded-xl border border-line bg-panel text-left sm:flex-row">
        <div className="flex-1 p-6">
          <div className="mb-5 flex items-center gap-3">
            <img src={`https://image.tmdb.org/t/p/w185${r.screening.movie.posterPath}`} alt=""
              className="h-20 w-14 rounded-md object-cover" />
            <div>
              <p className="font-display text-xl font-bold">{r.screening.movie.title}</p>
              <p className="text-xs text-muted">CinéPlace Abidjan</p>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-4">
            {info.map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-muted">{label}</dt>
                <dd className="font-mono text-sm">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="flex flex-col items-center justify-center border-t border-dashed border-line p-6 sm:border-t-0 sm:border-l">
          <img src={qr} alt="QR code du billet" className="w-32 rounded-lg" />
          <p className="mt-2 font-mono text-xs text-muted">CP-{r.id.slice(-8).toUpperCase()}</p>
        </div>
      </div>
    </>
  );
}