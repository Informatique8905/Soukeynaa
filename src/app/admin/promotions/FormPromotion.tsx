"use client";

import { Fragment, useMemo, useState } from "react";
import Link from "next/link";
import { creerPromotion, modifierPromotion } from "./actions";
import { Champ, bouton, champ, caseACocher } from "@/components/admin/ui";
import { ORDRE_PUBLICS, UNIVERS_LABELS } from "@/lib/constants";

/** Valeurs de pré-remplissage — utilisé par l'édition (id présent) et
 *  par la duplication (pas d'id : nouvelle promo pré-remplie). */
export type PromoInitiales = {
  nom: string;
  type: string;
  valeur: number;
  portee: string;
  cibleIds: number[];
  debut: string; // ISO ou "" si à choisir
  fin: string;
};

// Durées rapides : vente flash classique à campagne d'un mois.
const PRESETS = [
  { label: "Flash 24 h", heures: 24 },
  { label: "72 h", heures: 72 },
  { label: "7 jours", heures: 7 * 24 },
  { label: "30 jours", heures: 30 * 24 },
];

// datetime-local exige « YYYY-MM-DDTHH:mm » dans le fuseau local.
function versInput(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function FormPromotion({
  produits,
  categories,
  id,
  initiales,
}: {
  produits: { id: number; nom: string; categorieId: number }[];
  categories: { id: number; nom: string; univers: string }[];
  /** Présent = modification de la promo n°id ; absent = création. */
  id?: number;
  initiales?: PromoInitiales | null;
}) {
  const [portee, setPortee] = useState(initiales?.portee ?? "produits");
  const [cibles, setCibles] = useState<Set<number>>(
    () => new Set(initiales?.cibleIds ?? [])
  );
  const [debut, setDebut] = useState(
    initiales?.debut ? versInput(new Date(initiales.debut)) : ""
  );
  const [fin, setFin] = useState(
    initiales?.fin ? versInput(new Date(initiales.fin)) : ""
  );
  const [filtre, setFiltre] = useState("");

  const options = portee === "produits" ? produits : categories;
  const visibles = useMemo(() => {
    const t = filtre.trim().toLowerCase();
    return t ? options.filter((o) => o.nom.toLowerCase().includes(t)) : options;
  }, [options, filtre]);

  // Aperçu en direct : nombre de produits réellement concernés.
  const nbProduits =
    portee === "produits"
      ? cibles.size
      : produits.filter((p) => cibles.has(p.categorieId)).length;

  function preset(heures: number) {
    const d = new Date();
    setDebut(versInput(d));
    setFin(versInput(new Date(d.getTime() + heures * 3_600_000)));
  }

  function basculerCible(id: number, v: boolean) {
    setCibles((s) => {
      const n = new Set(s);
      if (v) n.add(id);
      else n.delete(id);
      return n;
    });
  }

  const action = id !== undefined ? modifierPromotion.bind(null, id) : creerPromotion;

  function caseCible(o: { id: number; nom: string }) {
    return (
      <label
        key={o.id}
        className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm text-foreground transition-colors hover:bg-muted"
      >
        <input
          type="checkbox"
          className={caseACocher}
          checked={cibles.has(o.id)}
          onChange={(e) => basculerCible(o.id, e.target.checked)}
        />
        <span className="truncate">{o.nom}</span>
      </label>
    );
  }

  return (
    <form
      action={action}
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      <Champ label="Nom *" className="sm:col-span-2">
        <input
          name="nom"
          required
          defaultValue={initiales?.nom}
          className={champ}
          placeholder="Ex. Soldes de fin d'année"
        />
      </Champ>
      <Champ label="Type *">
        <select
          name="type"
          required
          defaultValue={initiales?.type ?? "pourcentage"}
          className={champ}
        >
          <option value="pourcentage">Pourcentage (%)</option>
          <option value="montant">Montant (FCFA)</option>
        </select>
      </Champ>
      <Champ label="Valeur *">
        <input
          name="valeur"
          type="number"
          min={1}
          required
          defaultValue={initiales?.valeur}
          className={champ}
        />
      </Champ>
      <Champ label="Portée *">
        <select
          name="portee"
          required
          value={portee}
          onChange={(e) => {
            setPortee(e.target.value);
            setCibles(new Set());
            setFiltre("");
          }}
          className={champ}
        >
          <option value="produits">Produits</option>
          <option value="categories">Catégories</option>
        </select>
      </Champ>

      {/* Les cibles sélectionnées partent via ce champ masqué — le
          contrat de l'action serveur reste « cibleIds » en CSV. */}
      <input type="hidden" name="cibleIds" value={[...cibles].join(",")} />

      <div className="sm:col-span-2 lg:col-span-3">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-semibold text-foreground">
            {portee === "produits" ? "Produits concernés" : "Catégories concernées"}{" "}
            * — {cibles.size} sélectionné{cibles.size > 1 ? "s" : ""}
          </p>
          <input
            value={filtre}
            onChange={(e) => setFiltre(e.target.value)}
            placeholder="Filtrer…"
            className={`${champ} h-8 max-w-44 text-xs`}
          />
        </div>
        <div className="mt-2 grid max-h-56 grid-cols-1 gap-0.5 overflow-y-auto rounded-lg border border-border bg-white p-1.5 sm:grid-cols-2">
          {portee === "categories"
            ? ORDRE_PUBLICS.map((u) => {
                const t = filtre.trim().toLowerCase();
                const du = categories.filter(
                  (c) =>
                    c.univers === u && (!t || c.nom.toLowerCase().includes(t))
                );
                if (du.length === 0) return null;
                return (
                  <Fragment key={u}>
                    <p className="col-span-full px-2 pb-0.5 pt-2 text-[11px] font-bold uppercase tracking-wider text-vert-fonce">
                      {UNIVERS_LABELS[u]}
                    </p>
                    {du.map(caseCible)}
                  </Fragment>
                );
              })
            : visibles.map(caseCible)}
          {visibles.length === 0 && (
            <p className="col-span-full px-2 py-3 text-xs text-muted-foreground">
              Aucun résultat.
            </p>
          )}
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">
          ≈ {nbProduits} produit{nbProduits > 1 ? "s" : ""} concerné
          {nbProduits > 1 ? "s" : ""} par cette promotion.
        </p>
      </div>

      <div className="sm:col-span-2 lg:col-span-4">
        <p className="mb-1.5 text-xs font-semibold text-foreground">
          Durée rapide
        </p>
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((pr) => (
            <button
              key={pr.heures}
              type="button"
              onClick={() => preset(pr.heures)}
              className={bouton("secondaire", "sm")}
            >
              {pr.label}
            </button>
          ))}
        </div>
      </div>

      <Champ label="Début *" className="lg:col-span-2">
        <input
          name="debut"
          type="datetime-local"
          required
          value={debut}
          onChange={(e) => setDebut(e.target.value)}
          className={champ}
        />
      </Champ>
      <Champ label="Fin *" className="lg:col-span-2">
        <input
          name="fin"
          type="datetime-local"
          required
          value={fin}
          onChange={(e) => setFin(e.target.value)}
          className={champ}
        />
      </Champ>

      <div className="flex items-center justify-end gap-2 sm:col-span-2 lg:col-span-4">
        {initiales && (
          <Link href="/admin/promotions" className={bouton("fantome")}>
            Annuler
          </Link>
        )}
        <button className={bouton("primaire")} disabled={cibles.size === 0}>
          {id !== undefined ? "Mettre à jour" : "Créer la promotion"}
        </button>
      </div>
    </form>
  );
}
