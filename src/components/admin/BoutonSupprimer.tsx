"use client";

import { useState } from "react";
import { bouton } from "@/components/admin/ui";

/** Bouton de suppression générique avec confirmation native.
 *  L'action serveur renvoie un message d'erreur (string) ou null —
 *  les erreurs métier (ex. produit déjà commandé) sont affichées
 *  à l'admin au lieu de casser la page. */
export function BoutonSupprimer({
  nom,
  action,
  disabled,
  titreDesactive,
}: {
  /** Nom affiché dans la confirmation. */
  nom: string;
  action: () => Promise<string | null>;
  disabled?: boolean;
  titreDesactive?: string;
}) {
  const [enCours, setEnCours] = useState(false);

  if (disabled) {
    return (
      <button
        disabled
        title={titreDesactive}
        className={`${bouton("danger", "sm")} opacity-40`}
      >
        Supprimer
      </button>
    );
  }

  return (
    <button
      type="button"
      disabled={enCours}
      className={bouton("danger", "sm")}
      onClick={async () => {
        if (!confirm(`Supprimer définitivement « ${nom} » ?`)) return;
        setEnCours(true);
        try {
          const erreur = await action();
          if (erreur) alert(erreur);
        } finally {
          setEnCours(false);
        }
      }}
    >
      {enCours ? "Suppression…" : "Supprimer"}
    </button>
  );
}
