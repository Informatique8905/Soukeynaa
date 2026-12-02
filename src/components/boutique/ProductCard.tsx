import Link from "next/link";
import { ViewTransition } from "react";
import { fcfa } from "@/lib/format";
import { cloud } from "@/lib/image";
import { CoeurFav } from "./CoeurFav";
import { BoutonAjoutRapide } from "./BoutonAjoutRapide";

export interface CarteProduit {
  id?: number;
  slug: string;
  nom: string;
  prix: number;
  prixAffiche: number;
  image: string | null;
  enPromo: boolean;
  aVariantes?: boolean;
  /** Catégorie affichée en petit au-dessus du nom. */
  categorie?: string | null;
  /** Fin de la promo la plus proche (ISO) — affiche un compte à rebours. */
  finPromo?: string | null;
  /** Nom de la promo appliquée (badge carte offre / fiche produit). */
  nomPromo?: string | null;
  /** Stock réel (articles sans variantes). undefined = pas d'affichage stock. */
  stock?: number;
  /** false quand la même carte est déjà visible dans un autre rail de la page. */
  morph?: boolean;
}

export function ProductCard({ p }: { p: CarteProduit }) {
  const reduction =
    p.enPromo && p.prix > 0
      ? Math.round(((p.prix - p.prixAffiche) / p.prix) * 100)
      : 0;

  return (
    <Link
      href={`/produit/${p.slug}`}
      transitionTypes={["nav-forward"]}
      prefetch={true}
      className="cv-auto lift press group block rounded-[1.75rem] bg-white p-2.5 shadow-[0_14px_34px_-26px_rgb(23_21_18/0.4)] ring-1 ring-black/5"
    >
      <div className="zoom-scroll relative aspect-[4/4.25] overflow-hidden rounded-[1.35rem] bg-gradient-to-br from-vert-clair/80 via-blanc-casse to-dore-clair/60">
        {p.image ? (
          <ViewTransition name={p.id !== undefined && p.morph !== false ? `produit-${p.id}` : undefined} default="none" share="morph">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={cloud(p.image, 500) ?? p.image}
            alt={p.nom}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition duration-700 ease-out group-hover:scale-[1.07]"
          />
          </ViewTransition>
        ) : (
          <div className="flex h-full items-center justify-center text-noir opacity-20">
            
          </div>
        )}
        {reduction > 0 && (
          <span className="absolute left-2 top-2 rounded-full bg-bordeaux px-2.5 py-1 text-[11px] font-extrabold text-white shadow-md shadow-bordeaux/30">
            -{reduction}%
          </span>
        )}
        {p.id !== undefined && <CoeurFav produitId={p.id} />}
        {p.stock !== undefined && p.stock <= 5 && (
          <span
            className={`absolute bottom-2 left-2 rounded-full px-2.5 py-1 text-[10px] font-bold shadow-sm ${
              p.stock === 0
                ? "bg-noir/85 text-white"
                : "bg-amber-100/95 text-amber-800"
            }`}
          >
            {p.stock === 0 ? "Épuisé" : `Plus que ${p.stock}`}
          </span>
        )}
      </div>
      <div className="px-1.5 pb-1.5 pt-3">
        {p.categorie && (
          <p className="truncate text-[10px] font-extrabold uppercase tracking-[0.14em] text-gris-fonce">
            {p.categorie}
          </p>
        )}
        <p className="mt-0.5 line-clamp-2 min-h-10 text-sm font-bold leading-snug text-noir">
          {p.nom}
        </p>
        <div className="mt-1.5">
          <p className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
            <span className="whitespace-nowrap text-[15px] font-extrabold text-vert">{fcfa(p.prixAffiche)}</span>
            {p.prixAffiche < p.prix && (
              <span className="whitespace-nowrap text-xs text-gris-fonce line-through">{p.prix.toLocaleString("fr-FR")}</span>
            )}
          </p>
          <div className="mt-2 flex justify-end">
            <BoutonAjoutRapide
              produitId={p.id}
              actif={p.aVariantes === false}
              stock={p.stock}
              aVariantes={p.aVariantes}
            />
          </div>
        </div>
      </div>
    </Link>
  );
}
