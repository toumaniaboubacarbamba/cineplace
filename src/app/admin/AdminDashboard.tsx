/* eslint-disable @next/next/no-img-element */
"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { seatLabel, type Seat } from "@/lib/seat";
import AdminHeader, { type AdminTab } from "./AdminHeader";

type MovieItem = {
  id: string;
  title: string;
  posterPath: string | null;
  runtime: number | null;
};

type RoomItem = {
  id: string;
  name: string;
  totalSeats: number;
  standardCount: number;
  vipCount: number;
  duoCount: number;
  pmrCount: number;
};

type ScreeningItem = {
  id: string;
  movieId: string;
  movieTitle: string;
  posterPath: string | null;
  runtime: number | null;
  roomId: string;
  roomName: string;
  roomCapacity: number;
  startsAt: string;
  endsAt: string;
  price: number;
  vipPrice: number;
  bookedSeats: number;
  vipSeatsCount: number;
  revenue: number;
  vipRevenue: number;
};

type ReservationItem = {
  id: string;
  createdAt: string;
  scannedAt: string | null;
  userEmail: string;
  movieTitle: string;
  roomName: string;
  startsAt: string;
  endsAt: string;
  total: number;
  seats: Seat[];
};

type TmdbResult = {
  tmdbId: number;
  title: string;
  date: string;
};

type Period = "today" | "week" | "month" | "all";

type Props = {
  initialTab: AdminTab;
  movies: MovieItem[];
  rooms: RoomItem[];
  screenings: ScreeningItem[];
  reservations: ReservationItem[];
};

const ZONE = "Africa/Abidjan";
const fcfa = (n: number) => `${n.toLocaleString("fr-FR")} FCFA`;
const formatDuration = (min: number | null) =>
  min ? `${Math.floor(min / 60)}h${String(min % 60).padStart(2, "0")}` : "—";
const formatDay = (d: Date) =>
  d.toLocaleDateString("fr-FR", { timeZone: ZONE, weekday: "long", day: "numeric", month: "long" });
const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("fr-FR", { timeZone: ZONE, hour: "2-digit", minute: "2-digit" });
const formatShortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("fr-FR", { timeZone: ZONE, day: "numeric", month: "short" });
const abidjanDayKey = (d: Date) =>
  d.toLocaleDateString("en-CA", { timeZone: ZONE });

function defaultDateTimeValue() {
  const d = new Date(Date.now() + 2 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:00`;
}

export default function AdminDashboard({
  initialTab,
  movies,
  rooms,
  screenings,
  reservations,
}: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<AdminTab>(initialTab);
  const [roomFilter, setRoomFilter] = useState("all");

  const todayKey = abidjanDayKey(new Date());
  const hasTodayScreenings = screenings.some((s) => abidjanDayKey(new Date(s.startsAt)) === todayKey);
  const [period, setPeriod] = useState<Period>(hasTodayScreenings ? "today" : "all");

  // Modale nouvelle séance
  const [seanceOpen, setSeanceOpen] = useState(false);
  const [movieId, setMovieId] = useState(movies[0]?.id ?? "");
  const [roomId, setRoomId] = useState(rooms[0]?.id ?? "");
  const [startsAt, setStartsAt] = useState(defaultDateTimeValue);
  const [price, setPrice] = useState("3000");
  const [vipPrice, setVipPrice] = useState("5000");
  const [seanceError, setSeanceError] = useState("");
  const [seancePending, setSeancePending] = useState(false);

  // Modale import TMDB
  const [tmdbOpen, setTmdbOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [tmdbResults, setTmdbResults] = useState<TmdbResult[]>([]);
  const [tmdbStatus, setTmdbStatus] = useState("");
  const [tmdbBusy, setTmdbBusy] = useState(false);

  const nowMs = new Date().getTime();

  const periodScreenings = useMemo(() => {
    const now = new Date();
    const dayMs = 24 * 60 * 60 * 1000;
    return screenings.filter((s) => {
      if (period === "all") return true;
      const dt = new Date(s.startsAt);
      if (period === "today") return abidjanDayKey(dt) === abidjanDayKey(now);
      const diff = dt.getTime() - now.getTime();
      if (period === "week") return diff >= -7 * dayMs && diff <= 7 * dayMs;
      return diff >= -30 * dayMs && diff <= 30 * dayMs;
    });
  }, [screenings, period]);

  const kpis = useMemo(() => {
    const revenue = periodScreenings.reduce((sum, s) => sum + s.revenue, 0);
    const vipRevenue = periodScreenings.reduce((sum, s) => sum + s.vipRevenue, 0);
    const tickets = periodScreenings.reduce((sum, s) => sum + s.bookedSeats, 0);
    const vipTickets = periodScreenings.reduce((sum, s) => sum + s.vipSeatsCount, 0);
    const capacity = periodScreenings.reduce((sum, s) => sum + s.roomCapacity, 0);
    const occupancy = capacity ? Math.round((tickets / capacity) * 100) : 0;
    const activeRooms = new Set(periodScreenings.map((s) => s.roomId)).size;
    return { revenue, vipRevenue, tickets, vipTickets, capacity, occupancy, activeRooms };
  }, [periodScreenings]);

  const visibleScreenings = useMemo(() => {
    const list = roomFilter === "all"
      ? periodScreenings
      : periodScreenings.filter((s) => s.roomId === roomFilter);
    return [...list].sort((a, b) => new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime());
  }, [periodScreenings, roomFilter]);

  const totalSeatsAllRooms = rooms.reduce((sum, r) => sum + r.totalSeats, 0);

  async function createScreening(e: React.FormEvent) {
    e.preventDefault();
    setSeanceError("");
    setSeancePending(true);
    try {
      // Abidjan est en UTC+0 toute l'année
      const iso = startsAt.endsWith("Z") ? startsAt : `${startsAt}:00.000Z`;
      const res = await fetch("/api/admin/screenings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          movieId,
          roomId,
          startsAt: iso,
          price: Number(price),
          vipPrice: Number(vipPrice),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setSeanceError(data?.error ?? "Impossible de programmer la séance");
        return;
      }
      setSeanceOpen(false);
      router.refresh();
    } finally {
      setSeancePending(false);
    }
  }

  async function searchTmdb(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setTmdbBusy(true);
    setTmdbStatus("");
    try {
      const res = await fetch(`/api/admin/tmdb?q=${encodeURIComponent(query.trim())}`);
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setTmdbStatus(data?.error ?? "Erreur TMDB");
        return;
      }
      setTmdbResults(Array.isArray(data) ? data.slice(0, 8) : []);
      if (!data?.length) setTmdbStatus("Aucun film trouvé sur TMDB.");
    } finally {
      setTmdbBusy(false);
    }
  }

  async function importMovie(tmdbId: number) {
    setTmdbBusy(true);
    setTmdbStatus("");
    try {
      const res = await fetch("/api/admin/movies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tmdbId }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setTmdbStatus(data?.error ?? "Import impossible");
        return;
      }
      setTmdbStatus(`« ${data.title} » ajouté au catalogue.`);
      if (data.id) setMovieId(data.id);
      router.refresh();
    } finally {
      setTmdbBusy(false);
    }
  }

  const periodBtn = (p: Period) =>
    `rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
      period === p ? "bg-[#202531] text-white" : "text-muted hover:text-white"
    }`;

  const mobTabClass = (active: boolean) =>
    `shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
      active ? "bg-[#202531] text-white" : "text-muted hover:text-white"
    }`;

  return (
    <div className="min-h-screen flex flex-col">
      <AdminHeader
        activeSection={tab}
        onSelectTab={setTab}
        actions={
          <>
            <button
              type="button"
              onClick={() => setTmdbOpen(true)}
              className="hidden rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-white transition-colors hover:border-muted/60 sm:inline-flex"
            >
              + Importer film
            </button>
            <button
              type="button"
              onClick={() => {
                setSeanceError("");
                setSeanceOpen(true);
              }}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-primary/90"
            >
              <span className="sm:hidden">+ Séance</span>
              <span className="hidden sm:inline">+ Nouvelle séance</span>
            </button>
          </>
        }
      />

      {/* Navigation mobile */}
      <nav
        className="flex items-center gap-1.5 overflow-x-auto border-b border-line px-4 py-2.5 lg:hidden"
        aria-label="Sections mobile"
      >
        <button type="button" onClick={() => setTab("overview")} className={mobTabClass(tab === "overview")}>
          Aperçu
        </button>
        <button type="button" onClick={() => setTab("seances")} className={mobTabClass(tab === "seances")}>
          Séances
        </button>
        <button type="button" onClick={() => setTab("salles")} className={mobTabClass(tab === "salles")}>
          Salles
        </button>
        <button type="button" onClick={() => setTab("billetterie")} className={mobTabClass(tab === "billetterie")}>
          Billetterie
        </button>
        <Link href="/admin/salles" className={mobTabClass(false)}>
          Plan de salle
        </Link>
        <Link href="/admin/scan" className={mobTabClass(false)}>
          Contrôle billets
        </Link>
        <button type="button" onClick={() => setTmdbOpen(true)} className={mobTabClass(false)}>
          + Film TMDB
        </button>
      </nav>

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:gap-8 lg:px-8 lg:py-8">
        {/* Titre et période */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-display text-2xl font-bold sm:text-3xl">Pilotage du cinéma</h1>
            <p className="text-sm text-muted first-letter:uppercase">
              {formatDay(new Date())} • CinéPlace Abidjan • {movies.length} films au catalogue
            </p>
          </div>
          <div className="inline-flex gap-1 rounded-lg border border-line bg-panel p-1">
            <button type="button" onClick={() => setPeriod("today")} className={periodBtn("today")}>
              Aujourd’hui
            </button>
            <button type="button" onClick={() => setPeriod("week")} className={periodBtn("week")}>
              7 jours
            </button>
            <button type="button" onClick={() => setPeriod("month")} className={periodBtn("month")}>
              Ce mois
            </button>
            <button type="button" onClick={() => setPeriod("all")} className={periodBtn("all")}>
              Tout
            </button>
          </div>
        </div>

        {/* KPIs billetterie FCFA */}
        <section className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4" aria-label="Indicateurs clés">
          <div className="flex flex-col gap-1.5 rounded-xl border border-line bg-panel p-4 sm:p-5">
            <span className="text-xs font-semibold text-muted">Recettes billetterie</span>
            <span className="font-mono text-lg font-medium tabular-nums sm:text-2xl">
              {fcfa(kpis.revenue)}
            </span>
            <span className="text-xs text-muted">{periodScreenings.length} séances sur la période</span>
          </div>

          <div className="flex flex-col gap-1.5 rounded-xl border border-line bg-panel p-4 sm:p-5">
            <span className="text-xs font-semibold text-muted">Billets émis</span>
            <span className="font-mono text-lg font-medium tabular-nums sm:text-2xl">
              {kpis.tickets.toLocaleString("fr-FR")}
            </span>
            <span className="text-xs text-muted">
              Sur {kpis.capacity.toLocaleString("fr-FR")} places disponibles
            </span>
          </div>

          <div className="flex flex-col gap-1.5 rounded-xl border border-line bg-panel p-4 sm:p-5">
            <span className="text-xs font-semibold text-muted">Taux d’occupation</span>
            <span className="font-mono text-lg font-medium tabular-nums sm:text-2xl">
              {kpis.occupancy} %
            </span>
            <span className="text-xs text-muted">
              {kpis.activeRooms} {kpis.activeRooms > 1 ? "salles actives" : "salle active"}
            </span>
          </div>

          <div className="flex flex-col gap-1.5 rounded-xl border border-gold/70 bg-panel p-4 sm:p-5">
            <span className="text-xs font-semibold text-gold">Recettes VIP Balcon</span>
            <span className="font-mono text-lg font-medium tabular-nums text-gold sm:text-2xl">
              {fcfa(kpis.vipRevenue)}
            </span>
            <span className="text-xs text-muted">
              {kpis.vipTickets} {kpis.vipTickets > 1 ? "places VIP" : "place VIP"}
            </span>
          </div>
        </section>

        {/* Grille principale : Programmation + Gestion des salles */}
        {(tab === "overview" || tab === "seances" || tab === "salles") && (
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            {/* Programmation des séances */}
            {(tab === "overview" || tab === "seances") && (
              <section
                className={`${
                  tab === "seances" ? "lg:col-span-12" : "lg:col-span-8"
                } flex flex-col overflow-hidden rounded-xl border border-line bg-panel`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
                  <div>
                    <h2 className="font-display text-lg font-bold">Programmation des séances</h2>
                    <p className="text-xs text-muted">Séances programmées et taux de remplissage</p>
                  </div>
                  <select
                    aria-label="Filtrer par salle"
                    value={roomFilter}
                    onChange={(e) => setRoomFilter(e.target.value)}
                    className="rounded-lg border border-line bg-[#181c25] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    <option value="all">Toutes les salles</option>
                    {rooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                </div>

                {!visibleScreenings.length ? (
                  <p className="p-6 text-sm text-muted">
                    Aucune séance sur cette période. Clique sur « + Nouvelle séance » pour en programmer une.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-left">
                      <thead>
                        <tr className="border-b border-line bg-[#080a0e] text-xs font-semibold text-muted">
                          <th className="px-5 py-3">Film</th>
                          <th className="px-4 py-3">Salle</th>
                          <th className="px-4 py-3">Horaire</th>
                          <th className="px-4 py-3">Remplissage</th>
                          <th className="px-4 py-3 text-right">Recettes</th>
                          <th className="px-5 py-3 text-right">Statut</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line text-sm">
                        {visibleScreenings.map((s) => {
                          const startMs = new Date(s.startsAt).getTime();
                          const endMs = new Date(s.endsAt).getTime();
                          const status =
                            nowMs >= startMs && nowMs <= endMs
                              ? "live"
                              : nowMs < startMs
                                ? "open"
                                : "past";
                          const pct = s.roomCapacity
                            ? Math.round((s.bookedSeats / s.roomCapacity) * 100)
                            : 0;
                          return (
                            <tr key={s.id} className="transition-colors hover:bg-[#181c25]">
                              <td className="px-5 py-3.5">
                                <Link href={`/screenings/${s.id}`} className="flex items-center gap-3">
                                  {s.posterPath ? (
                                    <img
                                      src={`https://image.tmdb.org/t/p/w92${s.posterPath}`}
                                      alt=""
                                      className="h-12 w-9 shrink-0 rounded object-cover"
                                    />
                                  ) : (
                                    <div className="h-12 w-9 shrink-0 rounded bg-line" />
                                  )}
                                  <div className="min-w-0">
                                    <p className="truncate font-semibold">{s.movieTitle}</p>
                                    <p className="font-mono text-xs text-muted">
                                      {formatDuration(s.runtime)} • {fcfa(s.price)}
                                    </p>
                                  </div>
                                </Link>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5">{s.roomName}</td>
                              <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs">
                                <span className="block text-sm">{formatTime(s.startsAt)}</span>
                                <span className="text-muted">{formatShortDate(s.startsAt)}</span>
                              </td>
                              <td className="px-4 py-3.5">
                                <div className="flex items-center gap-2">
                                  <div className="h-1.5 w-20 overflow-hidden rounded-full bg-line">
                                    <div
                                      className="h-full rounded-full bg-primary"
                                      style={{ width: `${Math.min(pct, 100)}%` }}
                                    />
                                  </div>
                                  <span className="font-mono text-xs text-muted">{pct} %</span>
                                </div>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono text-sm">
                                {fcfa(s.revenue)}
                              </td>
                              <td className="whitespace-nowrap px-5 py-3.5 text-right">
                                {status === "live" ? (
                                  <span className="rounded bg-primary/20 px-2.5 py-0.5 text-xs font-semibold text-red-200">
                                    En cours
                                  </span>
                                ) : status === "open" ? (
                                  <span className="rounded bg-[#202531] px-2.5 py-0.5 text-xs font-semibold">
                                    Ouverte
                                  </span>
                                ) : (
                                  <span className="rounded bg-line/60 px-2.5 py-0.5 text-xs font-semibold text-muted">
                                    Passée
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}

            {/* Gestion des salles */}
            {(tab === "overview" || tab === "salles") && (
              <section
                className={`${
                  tab === "salles" ? "lg:col-span-12" : "lg:col-span-4"
                } flex flex-col gap-4 rounded-xl border border-line bg-panel p-5`}
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold">Gestion des salles</h2>
                  <span className="font-mono text-xs text-muted">{totalSeatsAllRooms} sièges</span>
                </div>

                <div className="flex flex-col gap-3">
                  {rooms.map((room) => {
                    const roomScreenings = periodScreenings.filter((s) => s.roomId === room.id);
                    const isLive = screenings.some(
                      (s) =>
                        s.roomId === room.id &&
                        nowMs >= new Date(s.startsAt).getTime() &&
                        nowMs <= new Date(s.endsAt).getTime(),
                    );
                    const roomBooked = roomScreenings.reduce((sum, s) => sum + s.bookedSeats, 0);
                    const roomCap = roomScreenings.reduce((sum, s) => sum + s.roomCapacity, 0);
                    const occ = roomCap ? Math.round((roomBooked / roomCap) * 100) : 0;

                    return (
                      <div
                        key={room.id}
                        className="flex flex-col gap-2 rounded-lg border border-line bg-[#181c25] p-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold">{room.name}</span>
                          {isLive ? (
                            <span className="rounded bg-primary/20 px-2.5 py-0.5 text-xs font-semibold text-red-200">
                              En projection
                            </span>
                          ) : (
                            <span className="rounded bg-[#202531] px-2.5 py-0.5 text-xs font-semibold">
                              Disponible
                            </span>
                          )}
                        </div>
                        <div className="flex items-center justify-between text-xs text-muted">
                          <span>
                            {room.standardCount} Standard • {room.vipCount} VIP Balcon
                          </span>
                          <span className="font-mono text-white">{occ} % occ.</span>
                        </div>
                        <div className="flex items-center justify-between border-t border-line/70 pt-2 text-xs">
                          <span className="text-muted">
                            {room.duoCount} Duo • {room.pmrCount} PMR
                          </span>
                          <Link
                            href={`/admin/salles?room=${room.id}`}
                            className="font-semibold text-gold hover:underline"
                          >
                            Plan de salle →
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        )}

        {/* Suivi de la billetterie */}
        {(tab === "overview" || tab === "billetterie") && (
          <section className="flex flex-col overflow-hidden rounded-xl border border-line bg-panel">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
              <div>
                <h2 className="font-display text-lg font-bold">Suivi de la billetterie (FCFA)</h2>
                <p className="text-xs text-muted">Dernières réservations enregistrées</p>
              </div>
              <span className="font-mono text-xs text-muted">
                Standard 3 000 FCFA • VIP 5 000 FCFA
              </span>
            </div>

            {!reservations.length ? (
              <p className="p-6 text-sm text-muted">Aucune réservation pour le moment.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-line bg-[#080a0e] text-xs font-semibold text-muted">
                      <th className="px-5 py-3">Référence</th>
                      <th className="px-4 py-3">Client</th>
                      <th className="px-4 py-3">Film &amp; Séance</th>
                      <th className="px-4 py-3">Places</th>
                      <th className="px-4 py-3 text-right">Montant</th>
                      <th className="px-5 py-3 text-right">État</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line text-sm">
                    {reservations.map((r) => {
                      const hasVip = r.seats.some((s) => s.row === "H" || s.type === "VIP");
                      const isPast = new Date(r.endsAt).getTime() < nowMs;
                      const ref = `#CP-${r.id.slice(-8).toUpperCase()}`;
                      return (
                        <tr key={r.id} className="transition-colors hover:bg-[#181c25]">
                          <td className="whitespace-nowrap px-5 py-3 font-mono text-xs">
                            <Link href={`/billet/${r.id}`} className="hover:text-gold hover:underline">
                              {ref}
                            </Link>
                          </td>
                          <td className="px-4 py-3">{r.userEmail}</td>
                          <td className="whitespace-nowrap px-4 py-3 text-muted">
                            {r.movieTitle} • {formatShortDate(r.startsAt)} {formatTime(r.startsAt)}
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-block rounded px-2 py-0.5 font-mono text-xs ${
                                hasVip
                                  ? "border border-gold/60 bg-gold/10 text-gold"
                                  : "bg-[#202531] text-white"
                              }`}
                            >
                              {r.seats.map((s) => seatLabel(s)).join(", ")}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-sm">
                            {fcfa(r.total)}
                          </td>
                          <td className="whitespace-nowrap px-5 py-3 text-right text-xs font-semibold">
                            {r.scannedAt ? (
                              <span className="text-gold">Scanné • {formatTime(r.scannedAt)}</span>
                            ) : (
                              <span className={isPast ? "text-muted" : "text-white"}>
                                {isPast ? "Passée" : "Validé"}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </main>

      {/* Modale Nouvelle séance */}
      {seanceOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-seance-title"
        >
          <form
            onSubmit={createScreening}
            className="flex w-full max-w-md flex-col gap-4 rounded-xl border border-line bg-panel p-6"
          >
            <div className="flex items-center justify-between">
              <h3 id="modal-seance-title" className="font-display text-lg font-bold">
                Programmer une séance
              </h3>
              <button
                type="button"
                onClick={() => setSeanceOpen(false)}
                className="text-sm text-muted hover:text-white"
              >
                ✕
              </button>
            </div>

            <label className="flex flex-col gap-1.5 text-xs font-semibold">
              <span className="text-muted">Film</span>
              <select
                value={movieId}
                onChange={(e) => setMovieId(e.target.value)}
                required
                className="rounded-lg border border-line bg-bg px-3 py-2.5 text-sm text-white"
              >
                {movies.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5 text-xs font-semibold">
                <span className="text-muted">Salle</span>
                <select
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value)}
                  required
                  className="rounded-lg border border-line bg-bg px-3 py-2.5 text-sm text-white"
                >
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-semibold">
                <span className="text-muted">Date &amp; heure (Abidjan)</span>
                <input
                  type="datetime-local"
                  value={startsAt}
                  onChange={(e) => setStartsAt(e.target.value)}
                  required
                  className="rounded-lg border border-line bg-bg px-3 py-2.5 font-mono text-xs text-white"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1.5 text-xs font-semibold">
                <span className="text-muted">Tarif Standard (FCFA)</span>
                <input
                  type="number"
                  min={500}
                  step={500}
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  required
                  className="rounded-lg border border-line bg-bg px-3 py-2 font-mono text-sm text-white"
                />
              </label>

              <label className="flex flex-col gap-1.5 text-xs font-semibold">
                <span className="text-gold">Tarif VIP Balcon (FCFA)</span>
                <input
                  type="number"
                  min={500}
                  step={500}
                  value={vipPrice}
                  onChange={(e) => setVipPrice(e.target.value)}
                  required
                  className="rounded-lg border border-gold/50 bg-bg px-3 py-2 font-mono text-sm text-white"
                />
              </label>
            </div>

            {seanceError && (
              <p className="rounded-lg border border-primary/40 bg-primary/10 px-3 py-2 text-xs text-red-200">
                {seanceError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSeanceOpen(false)}
                className="rounded-lg border border-line bg-[#181c25] px-4 py-2 text-xs font-semibold"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={seancePending || !movieId || !roomId}
                className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {seancePending ? "Enregistrement…" : "Ajouter la séance"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modale Import film TMDB */}
      {tmdbOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-tmdb-title"
        >
          <div className="flex w-full max-w-lg flex-col gap-4 rounded-xl border border-line bg-panel p-6">
            <div className="flex items-center justify-between">
              <h3 id="modal-tmdb-title" className="font-display text-lg font-bold">
                Importer un film depuis TMDB
              </h3>
              <button
                type="button"
                onClick={() => setTmdbOpen(false)}
                className="text-sm text-muted hover:text-white"
              >
                ✕
              </button>
            </div>

            <form onSubmit={searchTmdb} className="flex gap-2">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ex: Interstellar, Dune, Gladiator…"
                className="min-w-0 flex-1 rounded-lg border border-line bg-bg px-3 py-2 text-sm text-white"
              />
              <button
                type="submit"
                disabled={tmdbBusy}
                className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                Rechercher
              </button>
            </form>

            {tmdbStatus && <p className="text-xs text-gold">{tmdbStatus}</p>}

            {!!tmdbResults.length && (
              <ul className="flex max-h-72 flex-col gap-2 overflow-y-auto">
                {tmdbResults.map((m) => (
                  <li
                    key={m.tmdbId}
                    className="flex items-center justify-between gap-3 rounded-lg border border-line bg-bg px-3 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{m.title}</p>
                      <p className="font-mono text-xs text-muted">{m.date || "Date inconnue"}</p>
                    </div>
                    <button
                      type="button"
                      disabled={tmdbBusy}
                      onClick={() => importMovie(m.tmdbId)}
                      className="shrink-0 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                    >
                      Importer
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
