"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { seatLabel, type Seat } from "@/lib/seat";
import AdminHeader from "../AdminHeader";

type ScreeningOption = {
  id: string;
  movieTitle: string;
  roomName: string;
  startsAt: string;
  endsAt: string;
};

type TicketRecord = {
  id: string;
  ref: string;
  userEmail: string;
  screeningId: string;
  movieTitle: string;
  roomName: string;
  startsAt: string;
  endsAt: string;
  total: number;
  scannedAt: string | null;
  createdAt: string;
  seats: Seat[];
};

type ScanOutcome =
  | { kind: "valid"; reservation: TicketRecord }
  | { kind: "confirmed"; reservation: TicketRecord }
  | { kind: "duplicate"; reservation: TicketRecord; error: string }
  | { kind: "wrong_screening"; reservation: TicketRecord; error: string }
  | { kind: "error"; error: string };

type BarcodeDetectorLike = {
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
};

type Props = {
  screenings: ScreeningOption[];
  initialReservations: TicketRecord[];
};

const ZONE = "Africa/Abidjan";
const fcfa = (n: number) => `${n.toLocaleString("fr-FR")} FCFA`;
const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("fr-FR", { timeZone: ZONE, hour: "2-digit", minute: "2-digit" });
const formatShortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("fr-FR", { timeZone: ZONE, day: "numeric", month: "short" });

export default function TicketScanner({ screenings, initialReservations }: Props) {
  const router = useRouter();
  const [selectedScreeningId, setSelectedScreeningId] = useState<string>("all");
  const [overrides, setOverrides] = useState<Record<string, TicketRecord>>({});
  const [manualCode, setManualCode] = useState("");
  const [outcome, setOutcome] = useState<ScanOutcome | null>(null);
  const [rejectedCount, setRejectedCount] = useState(0);
  const [busy, setBusy] = useState(false);

  // Caméra QR
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraNote, setCameraNote] = useState("");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastScannedRef = useRef<{ code: string; at: number }>({ code: "", at: 0 });

  const reservations = useMemo(() => {
    const map = new Map(initialReservations.map((r) => [r.id, r]));
    for (const rec of Object.values(overrides)) {
      map.set(rec.id, rec);
    }
    return [...map.values()];
  }, [initialReservations, overrides]);

  const activeScreening = screenings.find((s) => s.id === selectedScreeningId) ?? null;

  const filteredReservations = useMemo(
    () =>
      selectedScreeningId === "all"
        ? reservations
        : reservations.filter((r) => r.screeningId === selectedScreeningId),
    [reservations, selectedScreeningId],
  );

  const stats = useMemo(() => {
    const total = filteredReservations.length;
    const scanned = filteredReservations.filter((r) => r.scannedAt).length;
    const pending = total - scanned;
    return { total, scanned, pending };
  }, [filteredReservations]);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOn(false);
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const checkTicket = useCallback(
    async (code: string, confirm = false) => {
      const cleaned = code.trim();
      if (!cleaned) return;
      setBusy(true);
      try {
        const res = await fetch("/api/admin/scan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code: cleaned,
            screeningId: selectedScreeningId,
            confirm,
          }),
        });
        const data = await res.json().catch(() => null);

        if (res.ok && data?.reservation) {
          const rec: TicketRecord = data.reservation;
          if (data.status === "confirmed") {
            setOutcome({ kind: "confirmed", reservation: rec });
            setOverrides((prev) => ({ ...prev, [rec.id]: rec }));
            router.refresh();
          } else {
            setOutcome({ kind: "valid", reservation: rec });
          }
          return;
        }

        setRejectedCount((c) => c + 1);
        if (data?.status === "duplicate" && data?.reservation) {
          setOutcome({
            kind: "duplicate",
            reservation: data.reservation,
            error: data.error ?? "Billet déjà scanné",
          });
        } else if (data?.status === "wrong_screening" && data?.reservation) {
          setOutcome({
            kind: "wrong_screening",
            reservation: data.reservation,
            error: data.error ?? "Billet valable pour une autre séance",
          });
        } else {
          setOutcome({
            kind: "error",
            error: data?.error ?? "Billet invalide ou introuvable",
          });
        }
      } finally {
        setBusy(false);
      }
    },
    [selectedScreeningId, router],
  );

  async function startCamera() {
    setCameraNote("");
    const Detector = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike })
      .BarcodeDetector;
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraNote("Caméra indisponible sur ce navigateur. Utilise la saisie manuelle ci-dessous.");
      return;
    }
    if (!Detector) {
      setCameraNote("Lecture QR caméra non supportée par ce navigateur. Saisis la référence ci-dessous.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      setCameraOn(true);
    } catch {
      setCameraNote("Autorisation caméra refusée ou aucune caméra détectée.");
    }
  }

  useEffect(() => {
    if (!cameraOn || !videoRef.current || !streamRef.current) return;
    const video = videoRef.current;
    video.srcObject = streamRef.current;
    video.play().catch(() => {});

    const Detector = (window as unknown as { BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike })
      .BarcodeDetector;
    if (!Detector) return;

    const detector = new Detector({ formats: ["qr_code"] });
    let cancelled = false;
    let rafId = 0;

    const tick = async () => {
      if (cancelled) return;
      if (video.readyState >= 2) {
        try {
          const codes = await detector.detect(video);
          const raw = codes[0]?.rawValue?.trim();
          const now = Date.now();
          if (raw && (raw !== lastScannedRef.current.code || now - lastScannedRef.current.at > 3000)) {
            lastScannedRef.current = { code: raw, at: now };
            setManualCode(raw);
            await checkTicket(raw, false);
          }
        } catch {
          // ignore transient frame read errors
        }
      }
      rafId = window.setTimeout(tick, 350);
    };
    rafId = window.setTimeout(tick, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(rafId);
    };
  }, [cameraOn, checkTicket]);

  function onManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    checkTicket(manualCode, false);
  }

  return (
    <div className="flex min-h-screen flex-col">
      <AdminHeader
        activeSection="scan"
        actions={
          <span className="whitespace-nowrap rounded-lg border border-line bg-[#181c25] px-3 py-1.5 font-mono text-xs text-white tabular-nums">
            {activeScreening
              ? `${activeScreening.roomName} • ${formatTime(activeScreening.startsAt)}`
              : `${stats.scanned}/${stats.total} scannés`}
          </span>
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
        <Link href="/admin/salles" className="shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold text-muted">
          Plan de salle
        </Link>
        <span className="shrink-0 rounded-lg bg-[#202531] px-3 py-1.5 text-xs font-semibold text-white">
          Contrôle billets
        </span>
      </nav>

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {/* En-tête + Sélecteur de séance */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-display text-2xl font-bold sm:text-3xl">
              Contrôle des billets au guichet
            </h1>
            <p className="text-sm text-muted">
              Scanne le QR code du spectateur ou saisis la référence du billet pour valider l’accès en salle.
            </p>
          </div>
          <select
            aria-label="Sélectionner une séance"
            value={selectedScreeningId}
            onChange={(e) => {
              setSelectedScreeningId(e.target.value);
              setOutcome(null);
            }}
            className="max-w-full rounded-lg border border-line bg-panel px-3.5 py-2 text-xs font-semibold text-white sm:text-sm"
          >
            <option value="all">Toutes les séances ({reservations.length} billets)</option>
            {screenings.map((s) => (
              <option key={s.id} value={s.id}>
                {s.movieTitle} • {formatShortDate(s.startsAt)} {formatTime(s.startsAt)} ({s.roomName})
              </option>
            ))}
          </select>
        </div>

        {/* Grille 2 colonnes : Scanner + Flux d'entrées */}
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          {/* Terminal de scan QR */}
          <section className="flex flex-col gap-4 rounded-xl border border-line bg-panel p-5 sm:p-6 lg:col-span-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold">Lecteur QR Code</h2>
              <span className="rounded bg-[#181c25] px-2.5 py-0.5 font-mono text-xs text-muted">
                Guichet A
              </span>
            </div>

            {/* Viseur caméra */}
            <div className="relative flex min-h-56 flex-col items-center justify-center gap-3 overflow-hidden rounded-lg border border-line bg-[#080a0e] p-6">
              {cameraOn ? (
                <>
                  <video
                    ref={videoRef}
                    playsInline
                    muted
                    className="h-52 w-full rounded object-cover"
                  />
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="h-36 w-36 rounded-lg border-2 border-primary shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
                  </div>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="relative z-10 rounded-lg border border-line bg-panel/90 px-3.5 py-1.5 text-xs font-semibold text-white"
                  >
                    Arrêter la caméra
                  </button>
                </>
              ) : (
                <>
                  <div className="flex h-32 w-32 items-center justify-center rounded-lg border-2 border-primary bg-[#181c25]/50">
                    <svg
                      viewBox="0 0 24 24"
                      className="h-14 w-14 text-white"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      aria-hidden="true"
                    >
                      <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3" />
                      <rect x="7" y="7" width="4" height="4" rx="0.5" />
                      <rect x="13" y="7" width="4" height="4" rx="0.5" />
                      <rect x="7" y="13" width="4" height="4" rx="0.5" />
                      <path d="M13 13h2v2h-2zm2 2h2v2h-2z" />
                    </svg>
                  </div>
                  <span className="text-center text-xs text-muted">
                    Place le QR code du billet devant la caméra ou saisis la référence
                  </span>
                  <button
                    type="button"
                    onClick={startCamera}
                    className="rounded-lg border border-line bg-[#181c25] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#202531]"
                  >
                    Activer la caméra
                  </button>
                  {cameraNote && <p className="text-center text-xs text-gold">{cameraNote}</p>}
                </>
              )}
            </div>

            {/* Saisie manuelle */}
            <form onSubmit={onManualSubmit} className="flex gap-2">
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="Référence ex: CP-V3U0RM ou ID"
                className="min-w-0 flex-1 rounded-lg border border-line bg-[#181c25] px-3 py-2 font-mono text-sm text-white placeholder:text-muted/60 focus:border-primary focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy || !manualCode.trim()}
                className="shrink-0 rounded-lg bg-[#202531] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-line disabled:opacity-50"
              >
                Vérifier
              </button>
            </form>

            {/* Résultat du contrôle */}
            {outcome ? (
              outcome.kind === "error" ? (
                <div className="flex flex-col gap-2 rounded-lg border border-primary bg-[#181c25] p-4">
                  <span className="text-sm font-semibold text-red-300">
                    ✕ Contrôle refusé
                  </span>
                  <p className="text-xs text-muted">{outcome.error}</p>
                </div>
              ) : (
                <div
                  className={`flex flex-col gap-3 rounded-lg border bg-[#181c25] p-4 ${
                    outcome.kind === "valid" || outcome.kind === "confirmed"
                      ? "border-gold"
                      : "border-primary"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    {outcome.kind === "valid" && (
                      <span className="text-xs font-semibold text-gold">
                        ✓ Billet valide — Accès autorisé
                      </span>
                    )}
                    {outcome.kind === "confirmed" && (
                      <span className="text-xs font-semibold text-green-400">
                        ✓ Entrée validée ({formatTime(outcome.reservation.scannedAt!)})
                      </span>
                    )}
                    {outcome.kind === "duplicate" && (
                      <span className="text-xs font-semibold text-red-300">
                        ✕ Déjà scanné à {formatTime(outcome.reservation.scannedAt!)}
                      </span>
                    )}
                    {outcome.kind === "wrong_screening" && (
                      <span className="text-xs font-semibold text-red-300">
                        ✕ Autre séance
                      </span>
                    )}
                    <span className="font-mono text-xs text-muted">#{outcome.reservation.ref}</span>
                  </div>

                  {outcome.kind === "wrong_screening" && (
                    <p className="text-xs text-red-200">{outcome.error}</p>
                  )}

                  <div className="flex flex-col gap-1.5 text-sm">
                    <div className="flex justify-between gap-2">
                      <span className="text-muted">Spectateur</span>
                      <span className="truncate font-semibold">{outcome.reservation.userEmail}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-muted">Séance</span>
                      <span className="truncate text-right font-mono text-xs">
                        {outcome.reservation.movieTitle} • {outcome.reservation.roomName} ({formatTime(outcome.reservation.startsAt)})
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-muted">Places</span>
                      <span
                        className={`font-mono text-xs font-semibold ${
                          outcome.reservation.seats.some((s) => s.row === "H" || s.type === "VIP")
                            ? "text-gold"
                            : "text-white"
                        }`}
                      >
                        {outcome.reservation.seats.map((s) => seatLabel(s)).join(", ")}
                      </span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span className="text-muted">Montant payé</span>
                      <span className="font-mono tabular-nums">{fcfa(outcome.reservation.total)}</span>
                    </div>
                  </div>

                  {outcome.kind === "valid" ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => checkTicket(outcome.reservation.id, true)}
                      className="w-full rounded-lg bg-primary py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary/90 disabled:opacity-50"
                    >
                      {busy ? "Validation…" : "Valider l’entrée"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="w-full rounded-lg bg-[#202531] py-2.5 text-sm font-semibold text-muted"
                    >
                      {outcome.kind === "confirmed"
                        ? "Entrée validée"
                        : outcome.kind === "duplicate"
                          ? "Entrée déjà validée"
                          : "Mauvaise séance"}
                    </button>
                  )}
                </div>
              )
            ) : (
              <div className="rounded-lg border border-dashed border-line bg-[#181c25]/50 p-4 text-center text-xs text-muted">
                Scanne un QR code, saisis une référence ou clique sur un billet en attente dans la liste.
              </div>
            )}
          </section>

          {/* Flux d'entrées en direct */}
          <section className="flex flex-col overflow-hidden rounded-xl border border-line bg-panel lg:col-span-7">
            <div className="grid grid-cols-3 gap-4 border-b border-line px-5 py-4">
              <div className="flex flex-col">
                <span className="text-xs font-semibold text-muted">Billets scannés</span>
                <span className="font-mono text-xl font-medium tabular-nums sm:text-2xl">
                  {stats.scanned} / {stats.total}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-xs font-semibold text-muted">En attente</span>
                <span className="font-mono text-xl font-medium tabular-nums sm:text-2xl">
                  {stats.pending}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-xs font-semibold text-muted">Doublons / Refus</span>
                <span className="font-mono text-xl font-medium tabular-nums text-primary sm:text-2xl">
                  {rejectedCount}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between border-b border-line px-5 py-3">
              <h2 className="font-display text-lg font-bold">Historique des passages</h2>
              <span className="font-mono text-xs text-muted">Mise à jour en direct</span>
            </div>

            {!filteredReservations.length ? (
              <p className="p-6 text-sm text-muted">Aucun billet pour cette sélection.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-line bg-[#080a0e] text-xs font-semibold text-muted">
                      <th className="px-5 py-3">Réf.</th>
                      <th className="px-4 py-3">Spectateur</th>
                      <th className="px-4 py-3">Places</th>
                      <th className="px-4 py-3 text-right">Montant</th>
                      <th className="px-5 py-3 text-right">Statut</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line text-sm">
                    {filteredReservations.map((r) => {
                      const hasVip = r.seats.some((s) => s.row === "H" || s.type === "VIP");
                      return (
                        <tr
                          key={r.id}
                          onClick={() => {
                            setManualCode(r.ref);
                            checkTicket(r.id, false);
                          }}
                          className="cursor-pointer transition-colors hover:bg-[#181c25]"
                        >
                          <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs">
                            #{r.ref}
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="block truncate">{r.userEmail}</span>
                            <span className="block text-xs text-muted">
                              {r.movieTitle} • {formatTime(r.startsAt)}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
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
                          <td className="whitespace-nowrap px-4 py-3.5 text-right font-mono text-sm">
                            {fcfa(r.total)}
                          </td>
                          <td className="whitespace-nowrap px-5 py-3.5 text-right text-xs font-semibold">
                            {r.scannedAt ? (
                              <span className="text-gold">Scanné • {formatTime(r.scannedAt)}</span>
                            ) : (
                              <span className="text-white">En attente</span>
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
        </div>
      </main>
    </div>
  );
}
