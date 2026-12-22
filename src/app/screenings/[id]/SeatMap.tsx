"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

type Seat = { id: string; row: string; number: number; type: "STANDARD" | "VIP" };
type Props = { screeningId: string; seats: Seat[]; taken: string[]; price: number; vipPrice: number };

export default function SeatMap({ screeningId, seats, taken, price, vipPrice }: Props) {
  const [selected, setSelected] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const router = useRouter();

  const total = seats
    .filter((s) => selected.includes(s.id))
    .reduce((sum, s) => sum + (s.type === "VIP" ? vipPrice : price), 0);

  const toggle = (id: string) =>
    setSelected((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));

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
      router.refresh();
    }
  }

  return (
    <>
      <div className="mb-6 rounded-b-full border-b-4 border-gray-400 pb-2">ÉCRAN</div>
      <div className="grid grid-cols-10 gap-2">
        {seats.map((s) => {
          const isTaken = taken.includes(s.id);
          const color = isTaken
            ? "bg-gray-500 cursor-not-allowed"
            : selected.includes(s.id)
              ? "bg-green-600"
              : s.type === "VIP" ? "bg-amber-500" : "bg-blue-600";
          return (
            <button key={s.id} disabled={isTaken} onClick={() => toggle(s.id)}
              className={`rounded-t-lg py-2 text-xs text-white ${color}`}>
              {s.row}{s.number}
            </button>
          );
        })}
      </div>
      <p className="my-4 font-semibold">Total : {total} FCFA</p>
      <button onClick={book} disabled={!selected.length}
        className="rounded bg-red-600 px-6 py-2 text-white disabled:opacity-40">
        Réserver
      </button>
      <p className="mt-3">{message}</p>
    </>
  );
}