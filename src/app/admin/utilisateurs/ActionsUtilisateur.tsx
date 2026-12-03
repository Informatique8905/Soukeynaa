"use client";

import { useRef, useState } from "react";
import { Champ, bouton, champ } from "@/components/admin/ui";

async function executer(action: Promise<string | null>) {
  const erreur = await action;
  if (erreur) alert(erreur);
}

/** Bouton « Nouveau compte » : boîte de dialogue de création d'un
 *  compte vendeur ou admin (nom, email, mot de passe initial, rôle). */
export function NouveauCompte({
  action,
}: {
  action: (formData: FormData) => Promise<string | null>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [enCours, setEnCours] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className={bouton("primaire")}
      >
        Nouveau compte
      </button>
      <dialog
        ref={ref}
        onClick={(e) => {
          if (e.target === ref.current) ref.current?.close();
        }}
        className="m-auto w-full max-w-md rounded-2xl border border-border bg-background p-6 shadow-xl backdrop:bg-black/40"
      >
        <h3 className="text-sm font-bold text-foreground">
          Créer un compte staff
        </h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Le vendeur a accès aux ventes et au catalogue — pas aux
          paramètres, rapports ni à la gestion des comptes.
        </p>
        <form
          action={async (fd) => {
            setEnCours(true);
            try {
              const erreur = await action(fd);
              if (erreur) {
                alert(erreur);
              } else {
                ref.current?.close();
              }
            } finally {
              setEnCours(false);
            }
          }}
          className="mt-4 space-y-4"
        >
          <Champ label="Nom complet">
            <input name="nom" required minLength={2} className={champ} />
          </Champ>
          <Champ label="Email">
            <input name="email" type="email" required className={champ} />
          </Champ>
          <Champ
            label="Mot de passe initial"
            aide="8 caractères minimum — à communiquer à la personne"
          >
            <input
              name="motDePasse"
              type="text"
              required
              minLength={8}
              autoComplete="off"
              className={champ}
            />
          </Champ>
          <Champ label="Rôle">
            <select name="role" defaultValue="vendeur" className={champ}>
              <option value="vendeur">Vendeur — ventes + catalogue</option>
              <option value="admin">Administrateur — accès total</option>
            </select>
          </Champ>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => ref.current?.close()}
              className={bouton("secondaire")}
            >
              Annuler
            </button>
            <button disabled={enCours} className={bouton("primaire")}>
              {enCours ? "Création…" : "Créer le compte"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

/** Réinitialisation du mot de passe : prompt simple puis action serveur. */
export function ReinitialiserMdp({
  nom,
  action,
}: {
  nom: string;
  action: (formData: FormData) => Promise<string | null>;
}) {
  return (
    <button
      type="button"
      className={bouton("fantome", "sm")}
      title="Définir un nouveau mot de passe"
      onClick={async () => {
        const mdp = prompt(`Nouveau mot de passe pour ${nom} (8 caractères min.)`);
        if (!mdp) return;
        const fd = new FormData();
        fd.set("motDePasse", mdp);
        await executer(action(fd));
      }}
    >
      Mot de passe
    </button>
  );
}

/** Bascule actif/inactif et changement de rôle — confirmation native. */
export function BasculerUtilisateur({
  nom,
  label,
  confirmation,
  action,
  variante = "secondaire",
}: {
  nom: string;
  label: string;
  confirmation: string;
  action: () => Promise<string | null>;
  variante?: "secondaire" | "danger";
}) {
  return (
    <button
      type="button"
      className={bouton(variante, "sm")}
      onClick={async () => {
        if (confirm(confirmation.replace("{nom}", nom))) await executer(action());
      }}
    >
      {label}
    </button>
  );
}
