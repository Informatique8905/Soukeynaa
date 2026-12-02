"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

/** Pilule de recherche d'accueil : le placeholder tourne en verticale entre
 * les vraies catégories de la boutique (ex. « Rechercher « Robes » »). */
export function PiluleRecherche({ exemples }: { exemples: string[] }) {
  const [i, setI] = useState(0);

  useEffect(() => {
    if (
      exemples.length < 2 ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const id = setInterval(() => setI((v) => (v + 1) % exemples.length), 3000);
    return () => clearInterval(id);
  }, [exemples.length]);

  return (
    <div className="mt-4 flex items-center gap-2.5 motion-safe:animate-entree [animation-delay:60ms]">
      <Link
        href="/recherche"
        transitionTypes={["nav-forward"]}
        className="press group flex min-w-0 flex-1 items-center gap-3 rounded-full bg-white py-3.5 pl-4 pr-3 text-sm text-gris-fonce shadow-[0_10px_28px_-20px_rgb(23_21_18/0.35)] ring-1 ring-black/5 hover:ring-vert/40"
      >
        <span className="relative flex-1 overflow-hidden">
          {/* Réserve la hauteur d'une ligne */}
          <span className="invisible block truncate">Rechercher…</span>
          {exemples.map((e, k) => (
            <span
              key={e}
              aria-hidden={k !== i}
              className="absolute inset-0 block truncate transition-transform duration-300 ease-out"
              style={{ transform: `translateY(${(k - i) * 110}%)` }}
            >
              {e}
            </span>
          ))}
        </span>
        <span className="shrink-0 rounded-full bg-vert-clair px-3 py-1.5 text-[11px] font-extrabold text-vert">
          Rechercher
        </span>
      </Link>
      <Link
        href="/recherche"
        transitionTypes={["nav-forward"]}
        aria-label="Ouvrir les filtres de recherche"
        className="press grid h-12 shrink-0 place-items-center rounded-full bg-noir px-4 text-xs font-extrabold text-white shadow-lg shadow-noir/20 transition hover:bg-vert"
      >
        Filtres
      </Link>
    </div>
  );
}
