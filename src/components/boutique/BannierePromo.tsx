"use client";

import Link from "next/link";
import { CompteRebours } from "./CompteRebours";

/** Bandeau promo global (haut du layout boutique) : met en avant la
 *  promotion qui se termine le plus tôt, avec compte à rebours live.
 *  Disparaît de lui-même quand toutes les promos sont finies. */
export function BannierePromo({
  promos,
}: {
  promos: { nom: string; fin: string }[];
}) {
  if (promos.length === 0) return null;
  const proche = [...promos].sort((a, b) => a.fin.localeCompare(b.fin))[0];
  const autres = promos.length - 1;

  return (
    <Link
      href="/recherche?promo=1"
      className="block bg-dore px-4 py-1.5 text-center text-[11px] font-bold text-noir transition hover:brightness-95"
    >
      <span className="mr-1.5 inline-block animate-pulse" aria-hidden>
        ★
      </span>
      {proche.nom}
      {" — "}
      <CompteRebours fin={proche.fin} prefixe="fin dans" />
      {autres > 0 && (
        <span className="opacity-70"> · +{autres} autre{autres > 1 ? "s" : ""}</span>
      )}
      <span className="ml-2 underline underline-offset-2">Voir les offres →</span>
    </Link>
  );
}
