"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function Navbar() {
  const path = usePathname();
  const account = ["/compte", "/login", "/register"].some((p) =>
    path.startsWith(p),
  );
  const tab = (active: boolean) =>
    `border-b-2 py-1 text-sm font-semibold ${active ? "border-primary text-white" : "border-transparent text-muted"}`;

  return (
    <header className="border-b border-line">
      <nav className="mx-auto flex max-w-7xl items-center gap-6 px-4 py-3">
        <Link
          href="/"
          className="mr-2 flex items-center gap-2 font-display text-xl font-bold"
        >
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary">
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="white"
              aria-hidden="true"
            >
              <path
                d="M4 3h16v18H4zm2 2v3h2V5zm10 0v3h2V5zM6 11v2h2v-2zm10 0v2h2v-2zM6 16v3h2v-3zm10 0v3h2v-3z"
                fillRule="evenodd"
              />
            </svg>
          </span>
          CinéPlace
        </Link>
        <Link href="/" className={tab(!account)}>
          Films
        </Link>
        <Link href="/#affiche" className={tab(false)}>
          À l’affiche
        </Link>
        <Link href="/compte" className={tab(account)}>
          Mon compte
        </Link>
        {path === "/" ? (
          <div className="ml-auto flex items-center gap-3 text-xs font-semibold">
            <span className="hidden rounded-full border border-gold/40 px-3 py-1 text-gold sm:inline">
              VIP 5 000 FCFA
            </span>
            <Link
              href="/compte"
              className="rounded-lg border border-line bg-panel px-4 py-2"
            >
              👤 Mon compte
            </Link>
          </div>
        ) : (
          <Link
            href="/"
            className="ml-auto rounded-lg border border-line bg-panel px-4 py-2 text-sm font-semibold"
          >
            ← Retour aux films
          </Link>
        )}
      </nav>
    </header>
  );
}