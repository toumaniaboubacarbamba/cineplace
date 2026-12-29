"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

type Props = {
  mode: "login" | "register";
};

const inputClass =
  "rounded-lg border border-line bg-bg px-4 py-3 text-base text-white placeholder:text-muted/60 focus:border-primary focus:outline-none";

export default function AuthForm({ mode }: Props) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const router = useRouter();
  const isLogin = mode === "login";

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setPending(true);
    try {
      const res = await fetch(isLogin ? "/api/auth/login" : "/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))),
      });
      if (res.ok) {
        router.push("/");
        router.refresh();
        return;
      }
      const data = await res.json().catch(() => null);
      setError(data?.error ?? "Une erreur est survenue");
    } finally {
      setPending(false);
    }
  }

  const tabClass = (active: boolean) =>
    `rounded-md py-2.5 text-center text-sm font-semibold transition-colors ${
      active ? "bg-primary text-white" : "text-muted hover:text-white"
    }`;

  return (
    <main className="flex min-h-[calc(100vh-4.25rem)] w-full flex-col items-center justify-center px-4 py-12">
      <div className="flex w-full max-w-lg flex-col gap-7">
        <div className="flex flex-col items-center gap-2 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-lg bg-primary text-white">
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="currentColor" aria-hidden="true">
              <path
                d="M4 3h16v18H4zm2 2v3h2V5zm10 0v3h2V5zM6 11v2h2v-2zm10 0v2h2v-2zM6 16v3h2v-3zm10 0v3h2v-3z"
                fillRule="evenodd"
              />
            </svg>
          </span>
          <h1 className="font-display text-4xl font-bold">CinéPlace</h1>
          <p className="text-base text-muted">Accédez à vos billets et favoris à Abidjan</p>
        </div>

        <div className="flex flex-col gap-6 rounded-xl border border-line bg-panel p-7 sm:p-9">
          <div
            className="grid grid-cols-2 rounded-lg border border-line bg-bg p-1.5"
            role="tablist"
            aria-label="Authentification"
          >
            <Link href="/login" role="tab" aria-selected={isLogin} className={tabClass(isLogin)}>
              Connexion
            </Link>
            <Link href="/register" role="tab" aria-selected={!isLogin} className={tabClass(!isLogin)}>
              Inscription
            </Link>
          </div>

          <form onSubmit={submit} className="flex flex-col gap-5">
            <label className="flex flex-col gap-2">
              <span className="text-sm font-semibold">Adresse email</span>
              <input
                name="email"
                type="email"
                autoComplete="email"
                placeholder="amina.kone@abidjan.ci"
                required
                className={inputClass}
              />
            </label>

            <label className="flex flex-col gap-2">
              <span className="text-sm font-semibold">Mot de passe</span>
              <input
                name="password"
                type="password"
                autoComplete={isLogin ? "current-password" : "new-password"}
                placeholder={isLogin ? "••••••••" : "Minimum 8 caractères"}
                minLength={isLogin ? undefined : 8}
                maxLength={72}
                required
                className={inputClass}
              />
            </label>

            {error && (
              <p role="alert" className="rounded-lg border border-primary/40 bg-primary/10 px-4 py-2.5 text-sm text-red-200">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={pending}
              className="mt-2 w-full rounded-lg bg-primary py-3.5 text-base font-semibold text-white transition-colors hover:bg-primary/90 disabled:opacity-50"
            >
              {pending ? "Chargement…" : isLogin ? "Se connecter" : "Créer mon compte"}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
