"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function Login() {
  const [error, setError] = useState("");
  const router = useRouter();

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const res = await fetch("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))),
    });
    if (res.ok) router.push("/");
    else setError((await res.json()).error);
  }

  return (
    <form onSubmit={submit} className="mx-auto mt-20 flex max-w-xs flex-col gap-3">
      <input name="email" type="email" placeholder="Email" required className="rounded border p-2" />
      <input name="password" type="password" placeholder="Mot de passe" required className="rounded border p-2" />
      <button className="rounded bg-red-600 p-2 text-white">Se connecter</button>
      <Link href="/register" className="underline">Créer un compte</Link>
      <p>{error}</p>
    </form>
  );
}