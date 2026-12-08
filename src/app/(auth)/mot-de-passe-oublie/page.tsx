"use client";

import { useState } from "react";
import Link from "next/link";
import { Mail, MailCheck } from "lucide-react";
import { ChampAuth, EnTeteAuth } from "@/components/boutique/auth-ui";
import { demanderReinitialisation } from "./actions";

export default function PageMotDePasseOublie() {
  const [email, setEmail] = useState("");
  const [envoye, setEnvoye] = useState(false);
  const [erreur, setErreur] = useState("");
  const [chargement, setChargement] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErreur("");
    setChargement(true);
    const res = await demanderReinitialisation({ email });
    setChargement(false);
    if ("erreur" in res) {
      setErreur(res.erreur);
      return;
    }
    setEnvoye(true);
  }

  return (
    <main className="mx-auto max-w-md px-4 pb-10 pt-3">
      <EnTeteAuth />

      <div className="relative z-10 -mt-10 rounded-[1.75rem] bg-white p-6 shadow-xl shadow-noir/10 ring-1 ring-black/5">
        {envoye ? (
          <div className="text-center">
            <span className="mx-auto grid size-14 place-items-center rounded-full bg-vert-clair text-vert">
              <MailCheck className="size-7" aria-hidden />
            </span>
            <h1 className="mt-4 text-xl font-extrabold text-noir">
              Vérifiez votre boîte mail
            </h1>
            {/* Message volontairement flou : la page ne doit pas confirmer
                que l'adresse possède un compte. */}
            <p className="mt-2 text-sm text-gris-fonce">
              Si un compte existe pour{" "}
              <span className="font-semibold text-noir">{email}</span>, un
              lien de réinitialisation vient d&apos;être envoyé. Il est
              valable 30 minutes.
            </p>
            <Link
              href="/connexion"
              className="press mt-6 inline-flex items-center justify-center rounded-full bg-vert px-8 py-3.5 text-sm font-bold text-white shadow-lg shadow-vert/25 hover:bg-vert-fonce"
            >
              Retour à la connexion
            </Link>
          </div>
        ) : (
          <>
            <h1 className="text-center text-xl font-extrabold text-noir">
              Mot de passe oublié ?
            </h1>
            <p className="mt-1 text-center text-sm text-gris-fonce">
              Entrez votre email — nous vous envoyons un lien pour choisir
              un nouveau mot de passe.
            </p>

            <form onSubmit={onSubmit} className="mt-6 space-y-3.5">
              <ChampAuth
                icone={Mail}
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setErreur("");
                }}
                placeholder="Email"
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
                    Envoi…
                  </>
                ) : (
                  "Envoyer le lien"
                )}
              </button>
            </form>
          </>
        )}
      </div>

      <p className="mt-5 text-center text-sm text-gris-fonce">
        Vous vous souvenez ?{" "}
        <Link href="/connexion" className="font-semibold text-vert">
          Se connecter
        </Link>
      </p>
    </main>
  );
}
