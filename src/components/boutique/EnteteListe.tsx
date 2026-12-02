"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ShoppingCart } from "lucide-react";
import { useCompteurPanier } from "./BadgePanier";

/** En-tête des pages de liste (recherche, catégorie, publics, promos) :
 * bouton retour rond, zone centrale (recherche), panier avec badge —
 * puis grand titre + sous-titre, dans l'esprit des applications mobiles. */
export function EnteteListe({
  titre,
  sousTitre,
  compteur,
  panierCount = 0,
  children,
}: {
  titre: string;
  sousTitre?: string;
  compteur?: number;
  panierCount?: number;
  /** Zone centrale de la rangée du haut — la pilule de recherche. */
  children?: React.ReactNode;
}) {
  const router = useRouter();
  const n = useCompteurPanier(panierCount);

  return (
    <header className="motion-safe:animate-entree">
      <div className="flex items-center gap-2.5 pt-1">
        <button
          type="button"
          onClick={() => {
            // Arrivée directe (lien partagé, favori) : pas d'historique,
            // le retour renvoie alors vers l'accueil plutôt que nulle part.
            if (window.history.length > 1) router.back();
            else {
              window.dispatchEvent(new Event("soukeyna:navigation"));
              router.push("/", { transitionTypes: ["nav-back"] });
            }
          }}
          aria-label="Retour"
          className="press grid size-11 shrink-0 place-items-center rounded-full bg-white text-noir shadow-sm ring-1 ring-black/5 transition hover:bg-vert-clair hover:text-vert"
        >
          <ArrowLeft className="size-5" strokeWidth={2.25} />
        </button>
        <div className="min-w-0 flex-1">{children}</div>
        <Link
          href="/panier"
          transitionTypes={["nav-forward"]}
          aria-label={n > 0 ? `Panier, ${n} article${n > 1 ? "s" : ""}` : "Panier"}
          className="press relative grid size-11 shrink-0 place-items-center rounded-full bg-white text-noir shadow-sm ring-1 ring-black/5 transition hover:bg-vert-clair hover:text-vert"
        >
          <ShoppingCart className="size-5" strokeWidth={2.25} />
          {n > 0 && (
            <span
              key={n}
              className="absolute -right-0.5 -top-0.5 grid min-w-5 place-items-center rounded-full bg-bordeaux px-1 py-0.5 text-[10px] font-extrabold text-white shadow ring-2 ring-blanc-casse motion-safe:animate-entree"
            >
              {n > 99 ? "99+" : n}
            </span>
          )}
        </Link>
      </div>
      <div className="mt-4 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-[1.7rem] font-bold leading-tight tracking-tight text-noir sm:text-3xl">
            {titre}
          </h1>
          {sousTitre && (
            <p className="mt-1 text-sm text-gris-fonce">{sousTitre}</p>
          )}
        </div>
        {typeof compteur === "number" && (
          <span className="mb-0.5 shrink-0 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-vert shadow-sm ring-1 ring-black/5">
            {compteur} article{compteur > 1 ? "s" : ""}
          </span>
        )}
      </div>
    </header>
  );
}
