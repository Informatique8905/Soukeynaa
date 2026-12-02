"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { ArrowUpDown, ChevronDown } from "lucide-react";

export const TRIS = [
  { valeur: "", label: "Nouveautés" },
  { valeur: "prix-asc", label: "Prix croissant" },
  { valeur: "prix-desc", label: "Prix décroissant" },
] as const;

/** Puce de tri façon application : la liste native du téléphone s'ouvre
 * au toucher (select transparent par-dessus la puce) — fluide et fiable. */
export function PuceTri({ tri }: { tri: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const courant = TRIS.find((t) => t.valeur === tri) ?? TRIS[0];

  function changer(valeur: string) {
    const p = new URLSearchParams(params.toString());
    if (valeur) p.set("tri", valeur);
    else p.delete("tri");
    const qs = p.toString();
    window.dispatchEvent(new Event("soukeyna:navigation"));
    router.push(qs ? `${pathname}?${qs}` : pathname, {
      transitionTypes: ["nav-inline"],
    });
  }

  return (
    <span
      className={`press relative inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold ${
        tri
          ? "bg-vert text-white shadow-md shadow-vert/25"
          : "bg-white text-noir ring-1 ring-black/10 hover:bg-vert-clair hover:text-vert"
      }`}
    >
      <ArrowUpDown className="size-3.5" strokeWidth={2.5} />
      {courant.label}
      <ChevronDown className="size-3.5 opacity-60" strokeWidth={2.5} />
      <select
        aria-label="Trier les articles"
        value={tri}
        onChange={(e) => changer(e.target.value)}
        className="absolute inset-0 cursor-pointer opacity-0"
      >
        {TRIS.map((t) => (
          <option key={t.valeur} value={t.valeur}>
            {t.label}
          </option>
        ))}
      </select>
    </span>
  );
}
