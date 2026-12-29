/* eslint-disable @next/next/no-img-element */
import { Suspense } from "react";
import Link from "next/link";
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
  const ref = `CP-${r.id.slice(-8).toUpperCase()}`;
  const hasVip = r.seats.some((s) => s.seat.row === "H" || s.seat.type === "VIP");
  const info: [string, string, boolean?][] = [
    [
      "Date & heure",
      r.screening.startsAt.toLocaleString("fr-FR", {
        timeZone: "Africa/Abidjan",
        dateStyle: "medium",
        timeStyle: "short",
      }),
    ],
    ["Salle", r.screening.room.name],
    [
      "Places",
      r.seats.map((s) => seatLabel(s.seat) + (s.seat.row === "H" ? " (VIP)" : "")).join(", "),
      hasVip,
    ],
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
            {r.screening.movie.posterPath && (
              <img
                src={`https://image.tmdb.org/t/p/w185${r.screening.movie.posterPath}`}
                alt=""
                className="h-20 w-14 rounded-md object-cover"
              />
            )}
            <div>
              <p className="font-display text-xl font-bold">{r.screening.movie.title}</p>
              <p className="text-xs text-muted">CinéPlace Abidjan</p>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-4">
            {info.map(([label, value, accent]) => (
              <div key={label}>
                <dt className="text-xs text-muted">{label}</dt>
                <dd className={`font-mono text-sm ${accent ? "text-gold" : ""}`}>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="flex flex-col items-center justify-center border-t border-dashed border-line bg-[#181c25] p-6 sm:border-t-0 sm:border-l">
          <img src={qr} alt="QR code du billet" className="w-32 rounded-lg" />
          <p className="mt-2 font-mono text-xs text-muted">{ref}</p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <a
          href={`/api/reservations/${r.id}/pdf`}
          download={`billet-${ref}.pdf`}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-primary/90"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d="M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>Télécharger le billet (PDF)</span>
        </a>
        <Link
          href="/compte"
          className="rounded-lg border border-line bg-panel px-5 py-3 text-sm font-semibold transition-colors hover:border-muted/60"
        >
          Mes réservations
        </Link>
      </div>
    </>
  );
}
