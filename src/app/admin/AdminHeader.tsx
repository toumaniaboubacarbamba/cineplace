"use client";
import Link from "next/link";

export type AdminTab = "overview" | "seances" | "salles" | "billetterie";

type Props = {
  activeSection: AdminTab | "plan" | "scan";
  onSelectTab?: (tab: AdminTab) => void;
  actions?: React.ReactNode;
};

export default function AdminHeader({ activeSection, onSelectTab, actions }: Props) {
  const itemClass = (active: boolean) =>
    `whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
      active
        ? "bg-[#181c25] text-white"
        : "text-muted hover:text-white"
    }`;

  const tabs: { id: AdminTab; label: string }[] = [
    { id: "overview", label: "Vue d’ensemble" },
    { id: "seances", label: "Programmation" },
    { id: "salles", label: "Salles" },
    { id: "billetterie", label: "Billetterie" },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-[#080a0e]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <Link href="/" className="flex shrink-0 items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary text-white">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
                <path
                  d="M4 3h16v18H4zm2 2v3h2V5zm10 0v3h2V5zM6 11v2h2v-2zm10 0v2h2v-2zM6 16v3h2v-3zm10 0v3h2v-3z"
                  fillRule="evenodd"
                />
              </svg>
            </span>
            <span className="flex items-baseline gap-2">
              <span className="font-display text-lg font-bold tracking-tight">CinéPlace</span>
              <span className="hidden font-mono text-xs text-muted sm:inline">Abidjan</span>
            </span>
          </Link>
          <span className="hidden whitespace-nowrap rounded border border-line bg-[#181c25] px-2 py-0.5 text-xs font-semibold text-muted sm:inline">
            Back-office
          </span>
        </div>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Sections back-office">
          {tabs.map((t) =>
            onSelectTab ? (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectTab(t.id)}
                className={itemClass(activeSection === t.id)}
              >
                {t.label}
              </button>
            ) : (
              <Link key={t.id} href={`/admin?tab=${t.id}`} className={itemClass(activeSection === t.id)}>
                {t.label}
              </Link>
            ),
          )}
          <Link href="/admin/salles" className={itemClass(activeSection === "plan")}>
            Plan de salle
          </Link>
          <Link href="/admin/scan" className={itemClass(activeSection === "scan")}>
            Contrôle billets
          </Link>
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/"
            className="hidden rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold text-muted transition-colors hover:text-white sm:inline-flex"
          >
            ← Site
          </Link>
          {actions}
        </div>
      </div>
    </header>
  );
}
