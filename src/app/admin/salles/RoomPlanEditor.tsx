"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { seatLabel, seatPrice, type Seat } from "@/lib/seat";
import AdminHeader from "../AdminHeader";

type SeatType = Seat["type"];

type RoomWithSeats = {
  id: string;
  name: string;
  seats: Seat[];
};

type Props = {
  rooms: RoomWithSeats[];
  initialRoomId?: string;
};

const STANDARD_PRICE = 3000;
const VIP_PRICE = 5000;
const fcfa = (n: number) => `${n.toLocaleString("fr-FR")} FCFA`;

const BRUSHES: { type: SeatType; label: string; swatch: string }[] = [
  { type: "STANDARD", label: "Standard (3 000)", swatch: "bg-[#202531] border border-line" },
  { type: "VIP", label: "VIP Balcon (5 000)", swatch: "bg-gold" },
  { type: "SOLO", label: "Solo", swatch: "bg-teal-700" },
  { type: "DUO", label: "Duo (×2)", swatch: "bg-purple-700 w-4" },
  { type: "PMR", label: "PMR", swatch: "bg-blue-600" },
];

function seatStyle(type: SeatType) {
  if (type === "VIP") return "w-9 border border-gold bg-gold/15 text-gold";
  if (type === "DUO") return "w-14 border border-purple-500/70 bg-purple-700/35 text-purple-100";
  if (type === "SOLO") return "w-9 border border-teal-500/70 bg-teal-700/35 text-teal-100";
  if (type === "PMR") return "w-9 border border-blue-500/80 bg-blue-600/30 text-blue-100";
  return "w-9 border border-line bg-[#202531] text-white";
}

export default function RoomPlanEditor({ rooms, initialRoomId }: Props) {
  const router = useRouter();
  const defaultRoom = rooms.find((r) => r.id === initialRoomId) ?? rooms[0];
  const [activeRoomId, setActiveRoomId] = useState(defaultRoom?.id ?? "");
  const [brush, setBrush] = useState<SeatType>("STANDARD");
  const [drafts, setDrafts] = useState<Record<string, Seat[]>>(() =>
    Object.fromEntries(rooms.map((r) => [r.id, r.seats.map((s) => ({ ...s }))])),
  );
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const activeRoom = rooms.find((r) => r.id === activeRoomId) ?? rooms[0];
  const seats = useMemo(
    () => (activeRoom ? drafts[activeRoom.id] ?? activeRoom.seats : []),
    [activeRoom, drafts],
  );
  const rows = useMemo(() => [...new Set(seats.map((s) => s.row))], [seats]);

  const stats = useMemo(() => {
    const counts = { STANDARD: 0, VIP: 0, SOLO: 0, DUO: 0, PMR: 0 };
    let potential = 0;
    for (const s of seats) {
      counts[s.type]++;
      potential += seatPrice(s, STANDARD_PRICE, VIP_PRICE);
    }
    return { counts, total: seats.length, potential };
  }, [seats]);

  function paintSeat(seatId: string) {
    if (!activeRoom) return;
    setBanner(null);
    setDrafts((prev) => ({
      ...prev,
      [activeRoom.id]: (prev[activeRoom.id] ?? activeRoom.seats).map((s) =>
        s.id === seatId ? { ...s, type: brush } : s,
      ),
    }));
  }

  function resetPlan() {
    if (!activeRoom) return;
    setDrafts((prev) => ({
      ...prev,
      [activeRoom.id]: activeRoom.seats.map((s) => ({ ...s })),
    }));
    setBanner(null);
  }

  async function savePlan() {
    if (!activeRoom) return;
    setSaving(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/admin/rooms/${activeRoom.id}/seats`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          seats: seats.map((s) => ({ id: s.id, type: s.type })),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setBanner({ kind: "err", text: data?.error ?? "Échec de l’enregistrement du plan." });
        return;
      }
      setBanner({
        kind: "ok",
        text: `Plan de ${activeRoom.name} enregistré et synchronisé avec la billetterie en ligne.`,
      });
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col">
      <AdminHeader
        activeSection="plan"
        actions={
          <button
            type="button"
            disabled={saving || !activeRoom}
            onClick={savePlan}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-primary/90 disabled:opacity-50"
          >
            <span>{saving ? "Enregistrement…" : "Enregistrer le plan"}</span>
          </button>
        }
      />

      {/* Navigation mobile */}
      <nav
        className="flex items-center gap-1.5 overflow-x-auto border-b border-line px-4 py-2.5 lg:hidden"
        aria-label="Sections mobile"
      >
        <Link href="/admin" className="shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold text-muted">
          ← Tableau de bord
        </Link>
        <span className="shrink-0 rounded-lg bg-[#202531] px-3 py-1.5 text-xs font-semibold text-white">
          Plan de salle
        </span>
        <Link href="/admin/scan" className="shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold text-muted">
          Contrôle billets
        </Link>
      </nav>

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {/* En-tête + Sélecteur de salle */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-display text-2xl font-bold sm:text-3xl">
              Configuration du plan de salle
            </h1>
            <p className="text-sm text-muted">
              Choisis un pinceau puis clique sur les fauteuils pour définir les zones Standard, Solo, Duo, PMR et VIP Balcon.
            </p>
          </div>
          <div className="inline-flex flex-wrap gap-1 rounded-lg border border-line bg-panel p-1">
            {rooms.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setActiveRoomId(r.id);
                  setBanner(null);
                }}
                className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  r.id === activeRoom?.id
                    ? "bg-[#202531] text-white"
                    : "text-muted hover:text-white"
                }`}
              >
                {r.name}
              </button>
            ))}
          </div>
        </div>

        {/* Bannière de confirmation ou erreur */}
        {banner && (
          <div
            role="status"
            className={`flex items-center justify-between rounded-lg border px-4 py-3 text-sm ${
              banner.kind === "ok"
                ? "border-gold/70 bg-gold/10 text-gold"
                : "border-primary/50 bg-primary/10 text-red-200"
            }`}
          >
            <span className="font-semibold">{banner.text}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-xs text-muted hover:text-white"
            >
              Fermer
            </button>
          </div>
        )}

        {/* Éditeur 2 colonnes */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <section className="flex flex-col gap-6 rounded-xl border border-line bg-panel p-5 sm:p-6 lg:col-span-8">
            {/* Palette de pinceaux */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-1 text-xs font-semibold text-muted">Pinceau :</span>
                {BRUSHES.map((b) => {
                  const active = brush === b.type;
                  return (
                    <button
                      key={b.type}
                      type="button"
                      onClick={() => setBrush(b.type)}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        active
                          ? "border-primary bg-primary text-white"
                          : b.type === "VIP"
                            ? "border-gold/60 bg-[#181c25] text-gold hover:bg-[#202531]"
                            : "border-line bg-[#181c25] text-white hover:bg-[#202531]"
                      }`}
                    >
                      <span className={`h-2.5 w-2.5 rounded-xs ${b.swatch}`} />
                      <span>{b.label}</span>
                    </button>
                  );
                })}
              </div>
              {activeRoom && (
                <span className="font-mono text-xs text-muted">{activeRoom.name}</span>
              )}
            </div>

            {/* Écran */}
            <div className="flex flex-col items-center gap-2 pt-1">
              <div className="h-2 w-4/5 rounded-full bg-primary" />
              <span className="font-mono text-xs tracking-widest text-muted">
                ÉCRAN • CINÉPLACE ABIDJAN
              </span>
            </div>

            {/* Grille des rangées */}
            <div className="overflow-x-auto py-2">
              <div className="mx-auto flex w-max flex-col items-center gap-2.5">
                {rows.map((row) => (
                  <div key={row} className="flex flex-col items-center gap-2">
                    {row === "H" && (
                      <div className="mt-2 w-full border-t border-gold/50 pt-2 text-center text-xs font-semibold text-gold">
                        Balcon VIP (rang H)
                      </div>
                    )}
                    <div className="flex items-center gap-1.5">
                      <span className="w-6 text-right font-mono text-xs text-muted">{row}</span>
                      {seats
                        .filter((s) => s.row === row)
                        .map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => paintSeat(s.id)}
                            title={`${seatLabel(s)} — ${s.type}`}
                            className={`flex h-8 items-center justify-center rounded-t-md font-mono text-xs transition-opacity hover:opacity-85 ${seatStyle(s.type)} ${
                              s.number === 0 ? "mr-2.5" : s.number === 11 ? "ml-2.5" : ""
                            }`}
                          >
                            {s.type === "PMR"
                              ? "♿"
                              : s.type === "DUO"
                                ? "Duo"
                                : s.type === "SOLO"
                                  ? "Solo"
                                  : `${row}${s.number}`}
                          </button>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Légende */}
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-line pt-4 text-xs text-muted">
              {BRUSHES.map((b) => (
                <span key={b.type} className="inline-flex items-center gap-1.5">
                  <span className={`h-3 w-3 rounded-xs ${b.swatch}`} />
                  {b.label}
                </span>
              ))}
            </div>
          </section>

          {/* Synthèse de la salle */}
          <aside className="flex flex-col gap-4 rounded-xl border border-line bg-panel p-5 sm:p-6 lg:col-span-4">
            <h2 className="font-display text-lg font-bold">Synthèse de la salle</h2>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1 rounded-lg border border-line bg-[#181c25] p-4">
                <span className="text-xs font-semibold text-muted">Sièges actifs</span>
                <span className="font-mono text-2xl font-medium tabular-nums">{stats.total}</span>
              </div>
              <div className="flex flex-col gap-1 rounded-lg border border-gold/70 bg-[#181c25] p-4">
                <span className="text-xs font-semibold text-gold">VIP Balcon</span>
                <span className="font-mono text-2xl font-medium tabular-nums text-gold">
                  {stats.counts.VIP}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2 border-t border-line pt-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted">Standard (3 000 FCFA)</span>
                <span className="font-mono tabular-nums">{stats.counts.STANDARD}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted">Solo</span>
                <span className="font-mono tabular-nums">{stats.counts.SOLO}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted">Places Duo (×2)</span>
                <span className="font-mono tabular-nums">{stats.counts.DUO}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted">Fauteuils PMR</span>
                <span className="font-mono tabular-nums">{stats.counts.PMR}</span>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-line pt-4">
              <span className="font-semibold">Potentiel 100 %</span>
              <span className="font-mono text-lg font-medium tabular-nums">
                {fcfa(stats.potential)}
              </span>
            </div>

            <div className="flex flex-col gap-2 pt-2">
              <button
                type="button"
                disabled={saving || !activeRoom}
                onClick={savePlan}
                className="w-full rounded-lg bg-primary py-3 text-sm font-semibold text-white transition-colors hover:bg-primary/90 disabled:opacity-50"
              >
                {saving ? "Enregistrement…" : "Enregistrer la configuration"}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={resetPlan}
                className="w-full rounded-lg border border-line bg-[#181c25] py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#202531]"
              >
                Réinitialiser le plan
              </button>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
