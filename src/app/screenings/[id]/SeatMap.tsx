"use client";
import { useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { seatPrice, seatLabel, type Seat } from "@/lib/seat";

export type { Seat };
type Props = { title: string; screeningId: string; seats: Seat[]; taken: string[]; price: number; vipPrice: number };

const Hall3D = dynamic(() => import("./Hall3D"), { ssr: false });

export default function SeatMap({ title, screeningId, seats, taken, price, vipPrice }: Props) {
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [mode, setMode] = useState<"2d" | "3d">("3d");
  const [focus, setFocus] = useState<Seat | null>(null);
  const [hover, setHover] = useState<Seat | null>(null);
  const [lightsOn, setLightsOn] = useState(true);

  const router = useRouter();

  const chosen = seats.filter((s) => selected.includes(s.id));
  const total = chosen.reduce((sum, s) => sum + seatPrice(s, price, vipPrice), 0);

  const toggle = (id: string) =>
    setSelected((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));

  function pick(s: Seat) {
    setFocus(selected.includes(s.id) ? null : s);
    toggle(s.id);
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

  const activeSeat = hover ?? focus;

  return (
    <>
      <div className="mb-4 flex justify-center gap-2">
        <button onClick={() => setMode(mode === "2d" ? "3d" : "2d")} className="rounded border px-3 py-1">
          Voir en {mode === "2d" ? "3D" : "2D"}
        </button>
      </div>

      {mode === "3d" ? (
        <div className="relative h-[75vh] overflow-hidden rounded-xl text-left text-white">
          <Hall3D
            title={title}
            seats={seats}
            taken={taken}
            selected={selected}
            focus={focus}
            lightsOn={lightsOn}
            onPick={pick}
            onHover={setHover}
          />
          <div className="pointer-events-none absolute bottom-4 left-4">
            <p className="text-xl font-bold">
              {activeSeat ? seatLabel(activeSeat) : "Choisis ta place"}
            </p>
            <p className="text-sm text-gray-300">
              {activeSeat ? `${seatPrice(activeSeat, price, vipPrice)} FCFA` : "Fais glisser pour regarder"}
            </p>
          </div>
          <div className="absolute right-4 top-4 flex gap-2 text-sm">
            {focus && (
              <button onClick={() => setFocus(null)} className="rounded border bg-black/60 px-3 py-1">
                ← Plan de la salle
              </button>
            )}
            <button onClick={() => setLightsOn(!lightsOn)} className="rounded border bg-black/60 px-3 py-1">
              {lightsOn ? "Éteindre" : "Allumer"} les lumières
            </button>
          </div>
        </div>
      ) : (
        <div className="mx-auto max-w-2xl">
          <div className="mb-6 rounded-b-full border-b-4 border-gray-400 pb-2">ÉCRAN</div>
          {[...new Set(seats.map((s) => s.row))].map((row) => (
            <div key={row} className={`mb-2 flex justify-center gap-1 ${row === "H" ? "mt-6 border-t-2 border-amber-500 pt-3" : ""}`}>
              {seats.filter((s) => s.row === row).map((s) => {
                const isTaken = taken.includes(s.id);
                const color = isTaken ? "bg-gray-600 cursor-not-allowed"
                  : selected.includes(s.id) ? "bg-green-600"
                  : { STANDARD: "bg-red-700", VIP: "bg-amber-600", SOLO: "bg-teal-700",
                      DUO: "bg-purple-700", PMR: "bg-blue-600" }[s.type];
                const size = s.type === "DUO" ? "w-20" : "w-10";
                const gap = s.number === 0 ? "mr-4" : s.number === 11 ? "ml-4" : "";
                return (
                  <button key={s.id} disabled={isTaken} onClick={() => toggle(s.id)}
                    title={seatLabel(s)}
                    className={`rounded-t-lg py-2 text-xs text-white ${size} ${gap} ${color} ${s.row === "H" ? "ring-2 ring-amber-400" : ""}`}>
                    {s.type === "PMR" ? "♿" : s.type === "DUO" ? "Duo" : s.type === "SOLO" ? "Solo" : `${s.row}${s.number}`}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}

      <p className="mt-4">{chosen.map(seatLabel).join(", ") || "Aucune place choisie"}</p>
      <p className="mb-4 font-semibold">{`Total : ${total} FCFA`}</p>
      <button onClick={book} disabled={!selected.length}
        className="rounded bg-red-600 px-6 py-2 text-white disabled:opacity-40">
        Réserver
      </button>
      <p className="mt-3">{message}</p>
    </>
  );
}