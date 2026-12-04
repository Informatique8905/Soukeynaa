"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShoppingCart } from "lucide-react";
import { useCompteurPanier } from "./BadgePanier";

// Pages où la barre serait redondante : le panier et le checkout
// affichent déjà leur propre synthèse.
const PAGES_EXCLUES = ["/panier", "/commander", "/connexion", "/inscription"];

/** Pilule flottante « panier » façon application : apparaît dès qu'un
 * article est ajouté, suit le compteur en direct (événements optimistes)
 * et invite à finaliser — au-dessus de la barre du bas sur mobile,
 * en coin sur grand écran. */
export function BarrePanierFlottante({ count }: { count: number }) {
  const pathname = usePathname();
  const n = useCompteurPanier(count);

  if (
    n <= 0 ||
    PAGES_EXCLUES.some((p) => pathname === p) ||
    pathname.startsWith("/commande/")
  ) {
    return null;
  }

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[92px] z-30 flex justify-center px-4 pb-[env(safe-area-inset-bottom)] md:bottom-6 md:justify-end md:px-6 print:hidden">
      <Link
        key={n}
        href="/panier"
        transitionTypes={["nav-forward"]}
        aria-label={`Voir le panier, ${n} article${n > 1 ? "s" : ""}`}
        className="press pointer-events-auto flex items-center gap-3 rounded-full bg-noir py-2.5 pl-4 pr-2.5 text-white shadow-xl shadow-noir/30 ring-1 ring-white/10 motion-safe:animate-entree"
      >
        <span className="relative grid place-items-center">
          <ShoppingCart className="size-5" strokeWidth={2.2} />
          <span className="absolute -right-2 -top-2 grid min-w-5 place-items-center rounded-full bg-dore px-1 py-0.5 text-[10px] font-extrabold text-noir shadow motion-safe:animate-entree">
            {n > 99 ? "99+" : n}
          </span>
        </span>
        <span className="text-xs font-bold">
          {n} article{n > 1 ? "s" : ""}
        </span>
        <span className="rounded-full bg-vert px-3.5 py-1.5 text-xs font-extrabold text-white">
          Voir le panier
        </span>
      </Link>
    </div>
  );
}
