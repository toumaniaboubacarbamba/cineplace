/* eslint-disable @next/next/no-img-element */
"use client";
import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { seatPrice, seatLabel, type Seat } from "@/lib/seat";
export type { Seat };

const Hall3D = dynamic(() => import("./Hall3D"), { ssr: false });

const COLORS: Record<Seat["type"], string> = {
  STANDARD: "#a60d19",
  VIP: "#b8861d",
  SOLO: "#0f766e",
  DUO: "#7e22ce",
  PMR: "#2563eb",
};

const LEGEND: [string, string][] = [
  ["Standard", COLORS.STANDARD],
  ["VIP Balcon", COLORS.VIP],
  ["Solo", COLORS.SOLO],
  ["Duo", COLORS.DUO],
  ["PMR", COLORS.PMR],
  ["Occupé", "#374151"],
  ["Choisi", "#f8fafc"],
];

const ZONE = "Africa/Abidjan";
const fcfa = (n: number) => `${n.toLocaleString("fr-FR")} FCFA`;

function seatHeadline(s: Seat) {
  if (s.type === "PMR") return `Fauteuil roulant • ${s.number === 0 ? "Gauche" : "Droite"}`;
  if (s.type === "SOLO") return `Rang ${s.row} • Fauteuil Solo`;
  if (s.type === "DUO") return `Rang ${s.row} • Banquette Duo`;
  return `Rang ${s.row} • Place ${s.number}`;
}

function seatTypeLabel(s: Seat) {
  if (s.row === "H" && s.type === "VIP") return "Balcon VIP";
  if (s.row === "H") return `Balcon VIP • ${s.type}`;
  return { STANDARD: "Orchestre Standard", VIP: "VIP", SOLO: "Solo", DUO: "Duo (2 places)", PMR: "Accès PMR" }[s.type];
}

type ConfirmedTicket = {
  id: string;
  ref: string;
  qrUrl: string;
  seats: Seat[];
  total: number;
};

type Props = {
  movieId: string;
  title: string;
  backdrop: string | null;
  roomName: string;
  startsAt: string;
  screeningId: string;
  seats: Seat[];
  taken: string[];
  price: number;
  vipPrice: number;
};

export default function SeatMap({
  movieId,
  title,
  backdrop,
  roomName,
  startsAt,
  screeningId,
  seats,
  taken,
  price,
  vipPrice,
}: Props) {
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [mode, setMode] = useState<"3d" | "2d">("3d");
  const [focus, setFocus] = useState<Seat | null>(null);
  const [hover, setHover] = useState<Seat | null>(null);
  const [lightsOn, setLightsOn] = useState(true);
  const [showLegend, setShowLegend] = useState(false);
  const [booking, setBooking] = useState(false);
  const [ticket, setTicket] = useState<ConfirmedTicket | null>(null);
  const router = useRouter();

  const chosen = useMemo(() => seats.filter((s) => selected.includes(s.id)), [seats, selected]);
  const total = useMemo(
    () => chosen.reduce((sum, s) => sum + seatPrice(s, price, vipPrice), 0),
    [chosen, price, vipPrice],
  );
  const availableCount = seats.length - taken.length;
  const active = hover ?? focus;

  const dateShort = new Date(startsAt).toLocaleDateString("fr-FR", {
    timeZone: ZONE,
    weekday: "short",
    day: "numeric",
    month: "short",
  });
  const timeShort = new Date(startsAt).toLocaleTimeString("fr-FR", {
    timeZone: ZONE,
    hour: "2-digit",
    minute: "2-digit",
  });

  function pick(s: Seat) {
    if (taken.includes(s.id)) return;
    const remove = selected.includes(s.id);
    const next = remove ? selected.filter((id) => id !== s.id) : [...selected, s.id];
    setSelected(next);
    if (mode === "3d") {
      setFocus(remove ? (next.length ? seats.find((x) => x.id === next[next.length - 1]) ?? null : null) : s);
    }
    setMessage("");
  }

  async function book() {
    if (!selected.length || booking) return;
    setBooking(true);
    setMessage("");
    try {
      const res = await fetch("/api/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ screeningId, seatIds: selected }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.id) {
        const qrUrl = await QRCode.toDataURL(data.id, { margin: 1, width: 220 });
        setTicket({
          id: data.id,
          ref: `CP-${String(data.id).slice(-8).toUpperCase()}`,
          qrUrl,
          seats: chosen,
          total,
        });
        setSelected([]);
        router.refresh();
        return;
      }
      setMessage(data?.error ?? "Impossible de finaliser la réservation");
      if (res.status === 409) {
        setSelected([]);
        setFocus(null);
        router.refresh();
      }
    } finally {
      setBooking(false);
    }
  }

  const pill = (activeState: boolean) =>
    `inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold backdrop-blur-md transition-colors ${
      activeState
        ? "border-white bg-white text-black"
        : "border-white/20 bg-black/50 text-white/90 hover:border-white/50 hover:bg-black/70"
    }`;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#050304] select-none">
      {/* Scène 3D plein écran */}
      {mode === "3d" ? (
        <div className={`h-full w-full transition-all duration-500 ${ticket ? "scale-[1.02] blur-md brightness-50" : ""}`}>
          <Hall3D
            title={title}
            backdrop={backdrop}
            seats={seats}
            taken={taken}
            selected={selected}
            focus={focus}
            lightsOn={lightsOn}
            onPick={pick}
            onHover={setHover}
          />
        </div>
      ) : (
        /* Plan 2D plein écran */
        <div className="flex h-full w-full flex-col items-center justify-center overflow-auto bg-[#080a0e] px-4 pt-24 pb-36">
          <div className="w-max">
            <div className="mb-8 flex flex-col items-center gap-2">
              <div className="h-2 w-4/5 rounded-full bg-primary shadow-[0_0_24px_rgba(217,27,36,0.55)]" />
              <span className="font-mono text-xs tracking-[0.25em] text-muted uppercase">Écran</span>
            </div>

            {[...new Set(seats.map((s) => s.row))].map((row) => (
              <div
                key={row}
                className={`mb-2 flex items-center justify-center gap-1.5 ${
                  row === "H" ? "mt-6 rounded-xl border border-gold/60 bg-gold/5 p-3" : "px-2"
                }`}
              >
                <span className="mr-1 w-5 text-right font-mono text-xs text-muted">{row}</span>
                {seats
                  .filter((s) => s.row === row)
                  .map((s) => {
                    const isTaken = taken.includes(s.id);
                    const isSel = selected.includes(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        disabled={isTaken}
                        onClick={() => pick(s)}
                        onMouseEnter={() => !isTaken && setHover(s)}
                        onMouseLeave={() => setHover(null)}
                        title={`${seatLabel(s)} • ${fcfa(seatPrice(s, price, vipPrice))}`}
                        style={{
                          background: isTaken ? "#27272a" : isSel ? "#ffffff" : COLORS[s.type],
                          color: isSel ? "#09090b" : isTaken ? "#71717a" : "#ffffff",
                        }}
                        className={`h-9 rounded-t-lg font-mono text-xs font-semibold transition-transform hover:scale-105 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100 ${
                          s.type === "DUO" ? "w-16" : "w-9"
                        } ${s.number === 0 ? "mr-3" : s.number === 11 ? "ml-3" : ""} ${
                          isSel ? "ring-2 ring-white/80" : ""
                        }`}
                      >
                        {s.type === "PMR" ? "♿" : s.type === "DUO" ? "Duo" : s.type === "SOLO" ? "Solo" : `${row}${s.number}`}
                      </button>
                    );
                  })}
              </div>
            ))}

            <ul className="mt-6 flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-muted">
              {LEGEND.map(([label, color]) => (
                <li key={label} className="flex items-center gap-1.5">
                  <span className="h-3 w-3 rounded-xs" style={{ background: color }} />
                  {label}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* HUD supérieur flottant */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex flex-wrap items-center justify-between gap-3 bg-linear-to-b from-black/85 via-black/45 to-transparent px-4 pt-4 pb-10 sm:px-8">
        <div className="pointer-events-auto flex items-center gap-3">
          <Link
            href="/"
            className="flex items-center gap-2 font-display text-sm font-bold tracking-wider uppercase text-white sm:text-base"
          >
            <span className="grid h-7 w-7 place-items-center rounded-md bg-primary text-white">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
                <path
                  d="M4 3h16v18H4zm2 2v3h2V5zm10 0v3h2V5zM6 11v2h2v-2zm10 0v2h2v-2zM6 16v3h2v-3zm10 0v3h2v-3z"
                  fillRule="evenodd"
                />
              </svg>
            </span>
            <span>CinéPlace</span>
          </Link>
          <span className="text-white/25">|</span>
          <Link
            href={`/movies/${movieId}`}
            className="text-xs font-semibold tracking-wide text-white/75 transition-colors hover:text-white uppercase"
          >
            ← Séances
          </Link>
        </div>

        <div className="pointer-events-auto flex flex-wrap items-center gap-2 sm:gap-3">
          <span className="hidden font-mono text-xs tracking-wider text-white/80 uppercase lg:inline">
            {title} • {dateShort} • {timeShort}
          </span>

          {mode === "3d" && (
            <button
              type="button"
              onClick={() => setLightsOn((v) => !v)}
              className={pill(!lightsOn)}
              title={lightsOn ? "Éteindre la salle et lancer la projection" : "Rallumer la salle"}
            >
              <svg
                viewBox="0 0 24 24"
                className="h-3.5 w-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.2 1 2h6c0-.8.4-1.5 1-2A7 7 0 0 0 12 2z" />
              </svg>
              <span>{lightsOn ? "Lumières" : "Projection"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMode((m) => (m === "3d" ? "2d" : "3d"))}
            className={pill(mode === "2d")}
          >
            {mode === "3d" ? "Plan 2D" : "Vue 3D"}
          </button>
        </div>
      </header>

      {/* Toast erreur / connexion */}
      {message && (
        <div className="fixed bottom-28 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 rounded-full border border-primary/60 bg-black/90 px-5 py-2.5 text-xs font-semibold text-white shadow-2xl backdrop-blur-md">
          <span>{message}</span>
          {message.startsWith("Connecte") && (
            <Link href="/login" className="rounded-full bg-primary px-3 py-1 text-white">
              Se connecter
            </Link>
          )}
        </div>
      )}

      {/* HUD inférieur flottant */}
      <footer className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex flex-col gap-3 bg-linear-to-t from-black/90 via-black/60 to-transparent px-4 pt-12 pb-5 sm:flex-row sm:items-end sm:justify-between sm:px-8 sm:pb-7">
        {/* Infos dynamiques à gauche */}
        <div className="pointer-events-auto flex flex-col gap-2">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
              {active ? seatHeadline(active) : roomName}
            </h1>
            <p className="font-mono text-xs text-white/70">
              {active
                ? `${seatTypeLabel(active)} • ${fcfa(seatPrice(active, price, vipPrice))}`
                : `${title} • ${availableCount} places libres • ${mode === "3d" ? "Glisse pour explorer" : "Clique sur un fauteuil"}`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {mode === "3d" && focus && (
              <button
                type="button"
                onClick={() => setFocus(null)}
                className="rounded-full border border-white/25 bg-black/55 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:border-white/60"
              >
                ← Vue d’ensemble
              </button>
            )}
            {mode === "3d" && !focus && chosen.length > 0 && (
              <button
                type="button"
                onClick={() => setFocus(chosen[chosen.length - 1])}
                className="rounded-full border border-gold/60 bg-gold/15 px-3 py-1 text-xs font-semibold text-gold backdrop-blur-md"
              >
                Vue depuis {seatLabel(chosen[chosen.length - 1])}
              </button>
            )}
            {chosen.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => pick(s)}
                title="Retirer ce fauteuil"
                className="inline-flex items-center gap-1 rounded-full border border-white/30 bg-white/15 px-2.5 py-1 font-mono text-xs text-white backdrop-blur-md hover:bg-white/25"
              >
                <span>{seatLabel(s)}</span>
                <span className="text-white/60">×</span>
              </button>
            ))}
            {mode === "3d" && (
              <button
                type="button"
                onClick={() => setShowLegend((v) => !v)}
                className="rounded-full border border-white/15 bg-black/40 px-2.5 py-1 text-xs text-white/70 hover:text-white"
              >
                {showLegend ? "Masquer légende" : "Légende"}
              </button>
            )}
          </div>

          {mode === "3d" && showLegend && (
            <ul className="flex flex-wrap gap-x-4 gap-y-1 rounded-lg border border-white/15 bg-black/75 px-3 py-2 text-xs text-white/80 backdrop-blur-md">
              {LEGEND.map(([label, color]) => (
                <li key={label} className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} />
                  {label}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Bouton Réserver à droite */}
        <div className="pointer-events-auto flex items-center justify-between gap-4 sm:justify-end">
          <div className="text-left sm:text-right">
            <span className="block text-[11px] font-semibold tracking-wider text-white/60 uppercase">
              {chosen.length
                ? `${chosen.length} ${chosen.length > 1 ? "places" : "place"}`
                : "Aucun siège"}
            </span>
            <span className="font-mono text-lg font-semibold text-white tabular-nums">
              {fcfa(total)}
            </span>
          </div>

          <button
            type="button"
            disabled={!selected.length || booking}
            onClick={book}
            className="rounded-full bg-white px-7 py-3 text-sm font-bold text-black shadow-lg transition-all hover:scale-[1.02] hover:bg-neutral-100 disabled:cursor-not-allowed disabled:bg-white/20 disabled:text-white/40 disabled:hover:scale-100"
          >
            {booking ? "Réservation…" : "Réserver"}
          </button>
        </div>
      </footer>

      {/* Modale Billet QR Code en overlay façon vidéo */}
      {ticket && (
        <div
          className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-5 bg-black/65 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Votre billet CinéPlace"
        >
          <article className="relative w-full max-w-xl overflow-hidden rounded-2xl bg-[#faf8f5] text-[#111318] shadow-2xl">
            {/* Encoches latérales de billet */}
            <span className="pointer-events-none absolute top-1/2 -left-3 h-6 w-6 -translate-y-1/2 rounded-full bg-black/80" />
            <span className="pointer-events-none absolute top-1/2 -right-3 h-6 w-6 -translate-y-1/2 rounded-full bg-black/80" />

            <div className="flex flex-col sm:flex-row">
              <div className="flex flex-1 flex-col justify-between gap-4 p-6">
                <div>
                  <p className="font-mono text-[11px] font-semibold tracking-widest text-neutral-500 uppercase">
                    CinéPlace Abidjan • Billet confirmé
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold uppercase tracking-tight">
                    {title}
                  </h2>
                </div>

                <div className="grid grid-cols-3 gap-3 border-y border-dashed border-neutral-300 py-3 font-mono text-xs">
                  <div>
                    <span className="block text-[10px] text-neutral-500 uppercase">Date</span>
                    <span className="font-semibold">{dateShort}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-neutral-500 uppercase">Heure</span>
                    <span className="font-semibold">{timeShort}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-neutral-500 uppercase">Salle</span>
                    <span className="font-semibold">{roomName}</span>
                  </div>
                </div>

                <div className="flex items-end justify-between gap-3">
                  <div>
                    <span className="block font-mono text-[10px] text-neutral-500 uppercase">
                      Places
                    </span>
                    <span className="font-mono text-sm font-bold">
                      {ticket.seats.map((s) => seatLabel(s)).join(", ")}
                    </span>
                  </div>
                  <span className="font-mono text-xl font-bold tabular-nums">
                    {fcfa(ticket.total)}
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-center justify-center gap-2 border-t border-dashed border-neutral-300 bg-[#f2efe9] p-6 sm:w-44 sm:border-t-0 sm:border-l">
                <img src={ticket.qrUrl} alt="QR code du billet" className="h-32 w-32 rounded-lg" />
                <span className="font-mono text-[11px] font-semibold tracking-wider text-neutral-600">
                  {ticket.ref}
                </span>
              </div>
            </div>
          </article>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <a
              href={`/api/reservations/${ticket.id}/pdf`}
              download={`billet-${ticket.ref}.pdf`}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-xs font-bold text-white hover:bg-primary/90"
            >
              Télécharger PDF
            </a>
            <Link
              href={`/billet/${ticket.id}`}
              className="rounded-full bg-white px-6 py-2.5 text-xs font-bold text-black hover:bg-neutral-200"
            >
              Ouvrir le billet
            </Link>
            <Link
              href="/compte"
              className="rounded-full border border-white/25 bg-black/60 px-6 py-2.5 text-xs font-semibold text-white hover:border-white/60"
            >
              Mes réservations
            </Link>
            <button
              type="button"
              onClick={() => setTicket(null)}
              className="rounded-full px-4 py-2.5 text-xs font-semibold text-white/70 hover:text-white"
            >
              Fermer
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
