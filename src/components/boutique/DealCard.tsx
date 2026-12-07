import Link from "next/link";
import { ViewTransition } from "react";
import { fcfa } from "@/lib/format";
import { cloud } from "@/lib/image";
import { CompteRebours } from "./CompteRebours";
import type { CarteProduit } from "./ProductCard";

/** Carte « offre » verte façon app : badge -X%, image ronde, défilement
 *  horizontal. Taille et structure fixes : hauteur constante, lignes
 *  réservées (catégorie, nom sur 2 lignes, pilule de compte à rebours en
 *  bas) pour que toutes les cellules aient exactement la même forme et ne
 *  bougent jamais — ni au scroll, ni quand le compte à rebours s'affiche
 *  ou change. */
export function DealCard({ p, categorie }: { p: CarteProduit; categorie?: string }) {
  const reduction =
    p.enPromo && p.prix > 0
      ? Math.round(((p.prix - p.prixAffiche) / p.prix) * 100)
      : 0;

  return (
    <Link
      href={`/produit/${p.slug}`}
      transitionTypes={["nav-forward"]}
      prefetch={true}
      className="lift press group relative flex h-52 w-36 shrink-0 snap-start flex-col items-center overflow-hidden rounded-3xl bg-gradient-to-br from-vert to-vert-fonce p-2.5 pt-3 text-center text-white shadow-md shadow-vert/20"
    >
      <span aria-hidden className="pointer-events-none absolute -right-10 -top-10 size-28 rounded-full bg-white/10 transition-transform duration-700 group-hover:scale-150" />
      {reduction > 0 && (
        <span className="absolute left-2 top-2 rounded-full bg-dore px-1.5 py-0.5 text-[10px] font-extrabold text-noir shadow">
          -{reduction}%
        </span>
      )}
      <div className="relative mt-2 h-16 w-16 shrink-0 overflow-hidden rounded-full bg-white/20 ring-[3px] ring-white/30 transition-transform duration-500 group-hover:-rotate-3 group-hover:scale-105">
        {p.image ? (
          <ViewTransition name={p.id !== undefined ? `produit-${p.id}` : undefined} default="none" share="morph">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={cloud(p.image, 300) ?? p.image}
            alt={p.nom}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover"
          />
          </ViewTransition>
        ) : (
          <div className="flex h-full items-center justify-center text-white/50" />
        )}
      </div>
      {/* Ligne catégorie toujours rendue (vide sinon) : position du nom identique d'une carte à l'autre */}
      <p className="relative mt-1.5 h-3.5 w-full truncate text-[9px] uppercase leading-tight tracking-wider opacity-80">
        {categorie ?? ""}
      </p>
      {/* Deux lignes réservées même pour un nom court : prix aligné partout */}
      <p className="relative mt-0.5 line-clamp-2 h-8 w-full text-xs font-semibold leading-4">
        {p.nom}
      </p>
      <p className="relative mt-1 flex h-4 items-baseline justify-center gap-1.5 whitespace-nowrap">
        <span className="text-[13px] font-extrabold">{fcfa(p.prixAffiche)}</span>
        {p.prixAffiche < p.prix && (
          <span className="text-[9px] line-through opacity-60">
            {p.prix.toLocaleString("fr-FR")}
          </span>
        )}
      </p>
      {/* Emplacement réservé en bas : la pilule apparaît après hydratation
          sans décaler la carte ; tabular-nums = largeur stable quand les
          chiffres défilent */}
      <p className="relative mt-auto flex h-5 items-center justify-center">
        {p.finPromo && (
          <span className="rounded-full bg-white/15 px-2 py-0.5 text-[9px] font-semibold tabular-nums">
            <CompteRebours fin={p.finPromo} prefixe="Fin dans" />
          </span>
        )}
      </p>
    </Link>
  );
}
