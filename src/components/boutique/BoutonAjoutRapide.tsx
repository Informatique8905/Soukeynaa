"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ajouterAuPanier } from "@/app/(boutique)/panier/actions";
import { deltaPanier } from "./BadgePanier";

/** Action des cartes produit : ajout réel en un tap pour les articles sans
 * variantes ; libellé d'orientation quand un choix taille/couleur est requis. */
export function BoutonAjoutRapide({
  produitId,
  actif,
  stock,
  aVariantes,
}: {
  produitId?: number;
  actif: boolean;
  stock?: number;
  aVariantes?: boolean;
}) {
  const router = useRouter();
  const [etat, setEtat] = useState<"neutre" | "envoi" | "ok" | "erreur">("neutre");
  const classes =
    "grid h-9 shrink-0 place-items-center rounded-full bg-vert px-3.5 text-[11px] font-extrabold text-white shadow-md shadow-vert/25 transition group-hover:bg-vert-fonce disabled:opacity-45";

  if (!actif || produitId === undefined) {
    return (
      <span aria-hidden className={classes}>
        {aVariantes ? "Choisir" : "Voir"}
      </span>
    );
  }

  const label =
    etat === "ok"
      ? "Ajouté"
      : etat === "erreur"
        ? "Indisponible"
        : etat === "envoi"
          ? "Ajout…"
          : "Ajouter";

  return (
    <button
      type="button"
      aria-label="Ajouter au panier"
      disabled={etat === "envoi" || stock === 0}
      onClick={async (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (etat === "envoi") return;
        setEtat("envoi");
        deltaPanier(1);
        try {
          const res = await ajouterAuPanier(produitId, null, 1);
          if (res?.erreur) throw new Error(res.erreur);
          setEtat("ok");
          router.refresh();
        } catch {
          deltaPanier(-1);
          setEtat("erreur");
        } finally {
          window.setTimeout(() => setEtat("neutre"), 1300);
        }
      }}
      className={`press ${classes}`}
    >
      {label}
    </button>
  );
}
