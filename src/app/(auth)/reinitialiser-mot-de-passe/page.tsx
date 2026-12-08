"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Lock, CheckCircle2 } from "lucide-react";
import { ChampAuth, EnTeteAuth } from "@/components/boutique/auth-ui";
import { reinitialiserMotDePasse } from "./actions";

function FormulaireReset() {
  const params = useSearchParams();
  const jeton = params.get("jeton") ?? "";
  const [motDePasse, setMotDePasse] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [fini, setFini] = useState(false);
  const [erreur, setErreur] = useState("");
  const [chargement, setChargement] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErreur("");
    if (motDePasse.length < 8) {
      setErreur("Le mot de passe doit contenir au moins 8 caractères.");
      return;
    }
    if (motDePasse !== confirmation) {
      setErreur("Les deux mots de passe ne correspondent pas.");
      return;
    }
    setChargement(true);
    const res = await reinitialiserMotDePasse({ jeton, motDePasse });
    setChargement(false);
    if ("erreur" in res) {
      setErreur(res.erreur);
      return;
    }
    setFini(true);
  }

  return (
    <main className="mx-auto max-w-md px-4 pb-10 pt-3">
      <EnTeteAuth />

      <div className="relative z-10 -mt-10 rounded-[1.75rem] bg-white p-6 shadow-xl shadow-noir/10 ring-1 ring-black/5">
        {!jeton ? (
          <div className="text-center">
            <h1 className="text-xl font-extrabold text-noir">Lien incomplet</h1>
            <p className="mt-2 text-sm text-gris-fonce">
              Ce lien de réinitialisation est incomplet — refaites une
              demande pour recevoir un nouveau lien.
            </p>
            <Link
              href="/mot-de-passe-oublie"
              className="press mt-6 inline-flex items-center justify-center rounded-full bg-vert px-8 py-3.5 text-sm font-bold text-white shadow-lg shadow-vert/25 hover:bg-vert-fonce"
            >
              Refaire une demande
            </Link>
          </div>
        ) : fini ? (
          <div className="text-center">
            <span className="mx-auto grid size-14 place-items-center rounded-full bg-vert-clair text-vert">
              <CheckCircle2 className="size-7" aria-hidden />
            </span>
            <h1 className="mt-4 text-xl font-extrabold text-noir">
              Mot de passe modifié
            </h1>
            <p className="mt-2 text-sm text-gris-fonce">
              Vous pouvez maintenant vous connecter avec votre nouveau mot
              de passe.
            </p>
            <Link
              href="/connexion"
              className="press mt-6 inline-flex items-center justify-center rounded-full bg-vert px-8 py-3.5 text-sm font-bold text-white shadow-lg shadow-vert/25 hover:bg-vert-fonce"
            >
              Se connecter
            </Link>
          </div>
        ) : (
          <>
            <h1 className="text-center text-xl font-extrabold text-noir">
              Nouveau mot de passe
            </h1>
            <p className="mt-1 text-center text-sm text-gris-fonce">
              Choisissez un mot de passe d&apos;au moins 8 caractères.
            </p>

            <form onSubmit={onSubmit} className="mt-6 space-y-3.5">
              <ChampAuth
                icone={Lock}
                motDePasse
                required
                minLength={8}
                autoComplete="new-password"
                value={motDePasse}
                onChange={(e) => {
                  setMotDePasse(e.target.value);
                  setErreur("");
                }}
                placeholder="Nouveau mot de passe"
              />
              <ChampAuth
                icone={Lock}
                motDePasse
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmation}
                onChange={(e) => {
                  setConfirmation(e.target.value);
                  setErreur("");
                }}
                placeholder="Confirmer le mot de passe"
              />
              {erreur && (
                <p
                  role="alert"
                  className="page-in rounded-xl bg-red-50 p-3 text-sm text-red-700"
                >
                  {erreur}
                </p>
              )}
              <button
                type="submit"
                disabled={chargement}
                className="press shine flex w-full items-center justify-center gap-2 rounded-full bg-vert py-4 text-[15px] font-bold text-white shadow-lg shadow-vert/25 hover:bg-vert-fonce disabled:opacity-50"
              >
                {chargement ? (
                  <>
                    <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                    Enregistrement…
                  </>
                ) : (
                  "Enregistrer le mot de passe"
                )}
              </button>
            </form>
          </>
        )}
      </div>

      <p className="mt-5 text-center text-sm text-gris-fonce">
        <Link href="/connexion" className="font-semibold text-vert">
          Retour à la connexion
        </Link>
      </p>
    </main>
  );
}

export default function PageReinitialiser() {
  return (
    <Suspense>
      <FormulaireReset />
    </Suspense>
  );
}
