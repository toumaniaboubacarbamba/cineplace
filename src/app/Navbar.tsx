"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function Navbar() {
  const path = usePathname();
  if (path.startsWith("/admin") || path.startsWith("/screenings/")) return null;
  const account = ["/compte", "/login", "/register"].some((p) =>
    path.startsWith(p),
  );
  const tab = (active: boolean) =>
    `whitespace-nowrap border-b-2 py-1 text-sm font-semibold transition-colors ${
      active ? "border-primary text-white" : "border-transparent text-muted hover:text-white"
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/95 backdrop-blur-sm">
      <nav className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2 font-display text-xl font-bold"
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
            <span>CinéPlace</span>
            <span className="hidden font-sans text-xs font-medium text-muted lg:inline">
              Abidjan
            </span>
          </Link>

          <div className="hidden items-center gap-6 md:flex">
            <Link href="/" className={tab(!account)}>
              Films
            </Link>
            <Link href="/#affiche" className={tab(false)}>
              À l’affiche
            </Link>
            <Link href="/compte" className={tab(account)}>
              Mon compte
            </Link>
          </div>
        </div>

        {path === "/" ? (
          <>
            <div className="flex items-center gap-4 md:hidden">
              <Link href="/" className={tab(!account)}>
                Films
              </Link>
              <Link href="/compte" className={tab(account)}>
                Mon compte
              </Link>
            </div>
            <div className="hidden items-center gap-3 text-xs font-semibold md:flex">
              <span className="rounded-full border border-gold/40 px-3 py-1 text-gold">
                VIP 5 000 FCFA
              </span>
              <Link
                href="/compte"
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-line bg-panel px-4 py-2 transition-colors hover:border-muted/60"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4 text-muted"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="8" r="4" />
                  <path d="M5 20a7 7 0 0 1 14 0" strokeLinecap="round" />
                </svg>
                <span>Mon compte</span>
              </Link>
            </div>
          </>
        ) : (
          <Link
            href="/"
            className="shrink-0 whitespace-nowrap rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold transition-colors hover:border-muted/60 sm:px-4 sm:text-sm"
          >
            ← <span className="sm:hidden">Films</span>
            <span className="hidden sm:inline">Retour aux films</span>
          </Link>
        )}
      </nav>
    </header>
  );
}
