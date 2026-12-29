"use client";
import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { seatPrice, seatLabel, type Seat } from "@/lib/seat";
export type { Seat };

const Hall3D = dynamic(() => import("./Hall3D"), { ssr: false });

const COLORS = { STANDARD: "#b00e1c", VIP: "#b7791f", SOLO: "#0f766e", DUO: "#7e22ce", PMR: "#2563eb" };
const LEGEND = [
  ["Standard", COLORS.STANDARD], ["VIP", COLORS.VIP], ["Solo", COLORS.SOLO], ["Duo", COLORS.DUO],
  ["Fauteuil roulant", COLORS.PMR], ["Occupé", "#4b5563"], ["Choisi", "#16a34a"],
];
const fcfa = (n: number) => `${n.toLocaleString("fr-FR")} FCFA`;

type Props = {
  title: string; backdrop: string | null; screeningId: string;
  seats: Seat[]; taken: string[]; price: number; vipPrice: number;
};

export default function SeatMap({ title, backdrop, screeningId, seats, taken, price, vipPrice }: Props) {
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [mode, setMode] = useState<"3d" | "2d">("3d");
  const [focus, setFocus] = useState<Seat | null>(null);
  const [hover, setHover] = useState<Seat | null>(null);
  const [lightsOn, setLightsOn] = useState(true);
  const router = useRouter();

  const chosen = seats.filter((s) => selected.includes(s.id));
  const total = chosen.reduce((sum, s) => sum + seatPrice(s, price, vipPrice), 0);
  const active = hover ?? focus;

  function pick(s: Seat) {
    const remove = selected.includes(s.id);
    setSelected(remove ? selected.filter((id) => id !== s.id) : [...selected, s.id]);
    setFocus(remove ? null : s);
    setMessage("");
  }

  async function book() {
    const res = await fetch("/api/reservations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ screeningId, seatIds: selected }),
    });
    const data = await res.json();
    setMessage(res.ok ? "Réservation confirmée" : data.error);
    if (res.ok || res.status === 409) {
      setSelected([]);
      setFocus(null);
      router.refresh();
    }
  }

  const tab = (on: boolean) =>
    `rounded-lg border px-3 py-1 text-sm ${on ? "border-primary bg-primary" : "border-line bg-panel"}`;
  const book_ = "rounded-lg bg-primary px-5 py-3 font-semibold disabled:opacity-40";

  return (
    <div className="grid gap-4 pb-28 lg:grid-cols-[1fr_320px] lg:pb-0">
      <section className="min-w-0 rounded-xl border border-line bg-panel p-3">
        <div className="mb-3 flex flex-wrap gap-2">
          <button className={tab(mode === "3d")} onClick={() => setMode("3d")}>Vue 3D</button>
          <button className={tab(mode === "2d")} onClick={() => setMode("2d")}>Plan 2D</button>
          {mode === "3d" && (
            <>
              <button className={`${tab(!focus)} ml-auto`} onClick={() => setFocus(null)}>Vue d’ensemble</button>
              <button className={`${tab(!!focus)} disabled:opacity-40`} disabled={!chosen.length}
                onClick={() => setFocus(chosen[chosen.length - 1])}>Depuis mon fauteuil</button>
              <button className={tab(false)} onClick={() => setLightsOn(!lightsOn)}>
                {lightsOn ? "Éteindre" : "Allumer"}
              </button>
            </>
          )}
        </div>

        {mode === "3d" ? (
          <div className="relative h-[55vh] overflow-hidden rounded-lg lg:h-[70vh]">
            <Hall3D title={title} backdrop={backdrop} seats={seats} taken={taken} selected={selected}
              focus={focus} lightsOn={lightsOn} onPick={pick} onHover={setHover} />
            <p className="pointer-events-none absolute bottom-3 left-3 rounded-lg border border-line bg-bg/80 px-3 py-2 font-mono text-sm">
              {active ? `${seatLabel(active)} · ${fcfa(seatPrice(active, price, vipPrice))}`
                : "Glisse pour regarder, clique sur un fauteuil"}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto py-4">
            <div className="mx-auto w-max">
              <div className="mb-6 rounded-b-full border-b-4 border-muted pb-2 text-center text-muted">ÉCRAN</div>
              {[...new Set(seats.map((s) => s.row))].map((row) => (
                <div key={row} className={`mb-2 flex justify-center gap-1 ${row === "H" ? "mt-5 rounded-lg border border-gold p-2" : "px-2"}`}>
                  {seats.filter((s) => s.row === row).map((s) => {
                    const isTaken = taken.includes(s.id);
                    return (
                      <button key={s.id} disabled={isTaken} onClick={() => pick(s)} title={seatLabel(s)}
                        style={{ background: isTaken ? "#4b5563" : selected.includes(s.id) ? "#16a34a" : COLORS[s.type] }}
                        className={`rounded-t-lg py-2 text-xs ${s.type === "DUO" ? "w-16" : "w-9"} ${s.number === 0 ? "mr-3" : s.number === 11 ? "ml-3" : ""}`}>
                        {s.type === "PMR" ? "♿" : s.type === "DUO" ? "Duo" : s.type === "SOLO" ? "Solo" : `${row}${s.number}`}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        )}

        <ul className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted">
          {LEGEND.map(([label, color]) => (
            <li key={label} className="flex items-center gap-1">
              <span className="h-3 w-3 rounded-full" style={{ background: color }} />{label}
            </li>
          ))}
        </ul>
      </section>

      <aside className="h-max rounded-xl border border-line bg-panel p-4">
        <h2 className="mb-3 text-xl font-bold">Votre réservation</h2>
        {!chosen.length && <p className="text-sm text-muted">Choisis un fauteuil dans la salle.</p>}
        {chosen.map((s) => (
          <p key={s.id} className="flex justify-between font-mono text-sm">
            <span>{seatLabel(s)}</span><span>{fcfa(seatPrice(s, price, vipPrice))}</span>
          </p>
        ))}
        <p className="my-4 flex justify-between border-t border-line pt-3 font-mono text-xl">
          <span>Total</span><span>{fcfa(total)}</span>
        </p>
        <button onClick={book} disabled={!selected.length} className={`${book_} hidden w-full lg:block`}>
          Réserver
        </button>
        {message && <p className="mt-3 text-gold">{message}</p>}
        {message === "Réservation confirmée" && <Link href="/compte" className="underline">Voir mes réservations</Link>}
        {message.startsWith("Connecte") && <Link href="/login" className="underline">Se connecter</Link>}
      </aside>

      {/* barre fixe sur mobile */}
      <div className="fixed inset-x-0 bottom-0 flex items-center justify-between border-t border-line bg-bg p-3 lg:hidden">
        <span className="font-mono">{fcfa(total)}</span>
        <button onClick={book} disabled={!selected.length} className={book_}>Réserver</button>
      </div>
    </div>
  );
}