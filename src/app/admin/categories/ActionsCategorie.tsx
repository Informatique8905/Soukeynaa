"use client";

import { useRef } from "react";
import {
  CaseLibellee,
  Champ,
  bouton,
  champ,
} from "@/components/admin/ui";

type CategorieEditable = {
  id: number;
  nom: string;
  ordre: number;
  active: boolean;
  univers: string;
  parentId: number | null;
  nbEnfants: number;
};

/** « Modifier » : ouvre une boîte de dialogue pré-remplie qui appelle
 *  l'action serveur modifierCategorie (nom, ordre, parent, actif). */
export function ModifierCategorie({
  categorie: c,
  racines,
  action,
}: {
  categorie: CategorieEditable;
  /** Racines du même public pouvant devenir parent (hors elle-même). */
  racines: { id: number; nom: string }[];
  action: (formData: FormData) => Promise<void>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const parentsPossibles = racines.filter((r) => r.id !== c.id);

  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className={bouton("secondaire", "sm")}
      >
        Modifier
      </button>
      <dialog
        ref={ref}
        onClick={(e) => {
          if (e.target === ref.current) ref.current?.close();
        }}
        className="m-auto w-full max-w-md rounded-2xl border border-border bg-background p-6 shadow-xl backdrop:bg-black/40"
      >
        <h3 className="text-sm font-bold text-foreground">
          Modifier « {c.nom} »
        </h3>
        <form
          action={async (fd) => {
            await action(fd);
            ref.current?.close();
          }}
          className="mt-4 space-y-4"
        >
          {/* Le schéma exige le public — on conserve celui de la catégorie
              (il se change via le sélecteur dédié, qui cascade). */}
          <input type="hidden" name="univers" value={c.univers} />
          <Champ label="Nom">
            <input name="nom" required defaultValue={c.nom} className={champ} />
          </Champ>
          <Champ label="Ordre" aide="Plus petit = affiché en premier">
            <input
              name="ordre"
              type="number"
              defaultValue={c.ordre}
              className={champ}
            />
          </Champ>
          {c.nbEnfants > 0 ? (
            <>
              <input type="hidden" name="parent" value="" />
              <p className="text-xs text-muted-foreground">
                Catégorie racine avec {c.nbEnfants} sous-catégorie
                {c.nbEnfants > 1 ? "s" : ""} — elle doit rester racine.
              </p>
            </>
          ) : (
            <Champ label="Parent">
              <select
                name="parent"
                defaultValue={c.parentId ?? ""}
                className={champ}
              >
                <option value="">Aucun (catégorie racine)</option>
                {parentsPossibles.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.nom}
                  </option>
                ))}
              </select>
            </Champ>
          )}
          <CaseLibellee name="active" defaultChecked={c.active}>
            Active
          </CaseLibellee>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => ref.current?.close()}
              className={bouton("secondaire")}
            >
              Annuler
            </button>
            <button className={bouton("primaire")}>Enregistrer</button>
          </div>
        </form>
      </dialog>
    </>
  );
}

/** « Supprimer » : confirmation native, puis action serveur qui refuse
 *  si la catégorie contient encore produits ou sous-catégories. */
export function BoutonSupprimerCategorie({
  nom,
  action,
}: {
  nom: string;
  action: () => Promise<void>;
}) {
  return (
    <button
      type="button"
      className={bouton("danger", "sm")}
      onClick={async () => {
        if (confirm(`Supprimer définitivement « ${nom} » ?`)) await action();
      }}
    >
      Supprimer
    </button>
  );
}
