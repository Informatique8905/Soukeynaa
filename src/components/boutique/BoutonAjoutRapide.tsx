"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Plus, X } from "lucide-react";
import { ajouterAuPanier } from "@/app/(boutique)/panier/actions";
import { deltaPanier } from "./BadgePanier";

/** Plus des cartes produit : ajout réel en un tap pour les articles sans
 * variantes ; simple affordance visuelle quand un choix taille/couleur est requis. */
export function BoutonAjoutRapide({
  produitId,
  actif,
  stock,
}: {
  produitId?: number;
  actif: boolean;
  stock?: number;
}) {
  const router = useRouter();
  const [etat, setEtat] = useState<"neutre" | "envoi" | "ok" | "erreur">("neutre");
  const classes =
    "grid size-9 shrink-0 place-items-center rounded-full bg-vert text-white shadow-md shadow-vert/25 transition group-hover:bg-vert-fonce disabled:opacity-45";

  if (!actif || produitId === undefined) {
    return (
      <span aria-hidden className={classes}>
        <Plus className="size-4" />
      </span>
    );
  }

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
      {etat === "ok" ? (
        <Check className="size-4" aria-hidden />
      ) : etat === "erreur" ? (
        <X className="size-4" aria-hidden />
      ) : (
        <Plus className="size-4" aria-hidden />
      )}
    </button>
  );
}
