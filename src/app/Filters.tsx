"use client";
import { useRouter, useSearchParams } from "next/navigation";

type Filter = { name: string; label: string; options: string[] };

export default function Filters({ filters }: { filters: Filter[] }) {
  const router = useRouter();
  const params = useSearchParams();

  function change(name: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(name, value);
    else next.delete(name);
    router.push(`/?${next}`, { scroll: false });
  }

  return (
    <div className="flex flex-wrap gap-2">
      {filters.map((f) => (
        <select key={f.name} aria-label={f.label} value={params.get(f.name) ?? ""}
          onChange={(e) => change(f.name, e.target.value)}
          className="rounded-lg border border-line bg-panel px-3 py-2 text-xs font-semibold">
          <option value="">{f.label}</option>
          {f.options.map((o) => <option key={o}>{o}</option>)}
        </select>
      ))}
    </div>
  );
}