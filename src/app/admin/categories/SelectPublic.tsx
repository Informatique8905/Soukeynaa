"use client";

import { useTransition } from "react";
import { UNIVERSES, UNIVERS_LABELS, type Universe } from "@/lib/constants";
import { champ } from "@/components/admin/ui";

// Sélecteur inline du public d'une catégorie — soumission immédiate au
// changement. Une sous-catégorie ne peut pas être réassignée seule :
// son public suit toujours celui de sa catégorie parente.
export function SelectPublic({
  univers,
  action,
  estEnfant,
}: {
  univers: string;
  action: (univers: string) => Promise<void>;
  estEnfant: boolean;
}) {
  const [enCours, demarrer] = useTransition();
  return (
    <select
      defaultValue={univers}
      disabled={estEnfant || enCours}
      title={
        estEnfant
          ? "Le public d'une sous-catégorie suit celui de son parent"
          : "Changer le public (les sous-catégories suivent)"
      }
      onChange={(e) => demarrer(() => action(e.target.value))}
      className={`${champ} w-auto py-1 text-xs font-semibold ${
        estEnfant ? "cursor-not-allowed opacity-60" : "cursor-pointer"
      }`}
      aria-label="Public de la catégorie"
    >
      {UNIVERSES.map((u: Universe) => (
        <option key={u} value={u}>
          {UNIVERS_LABELS[u]}
        </option>
      ))}
    </select>
  );
}
