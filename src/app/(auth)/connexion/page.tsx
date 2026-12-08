"use client";

import { signIn } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import Link from "next/link";
import { Mail, Lock, ShieldCheck } from "lucide-react";
import { ChampAuth, EnTeteAuth } from "@/components/boutique/auth-ui";

function FormulaireConnexion() {
  const params = useSearchParams();
  // Anti-open-redirect : seuls les chemins internes sont acceptés —
  // « //evil.com » (URL scheme-relative) et les URL absolues sont rejetés.
  const cb = params.get("callbackUrl") ?? "";
  const callbackUrl = cb.startsWith("/") && !cb.startsWith("//") ? cb : "/apres-connexion";
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [etapeTotp, setEtapeTotp] = useState(false);
  const [codeTotp, setCodeTotp] = useState("");
  const [erreur, setErreur] = useState("");
  const [chargement, setChargement] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErreur("");
    setChargement(true);
    const res = await signIn("credentials", {
      email,
      motDePasse,
      codeTotp: etapeTotp ? codeTotp : undefined,
      redirect: false,
    });
    setChargement(false);
    // Le compte a la 2FA active : le mot de passe est bon, il manque le code.
    if (res?.code === "totp_requis") {
      setEtapeTotp(true);
      return;
    }
    if (res?.code === "totp_invalide") {
      setEtapeTotp(true);
      setErreur("Code incorrect ou déjà utilisé");
      return;
    }
    if (res?.error) {
      setErreur(
        "Email ou mot de passe incorrect, ou compte temporairement bloqué",
      );
      return;
    }
    // Navigation complète (pas router.push) : le cache client du routeur
    // garde la version « non connecté » de l'en-tête/des pages — seul un
    // rechargement réel garantit l'état connecté partout.
    window.location.assign(callbackUrl);
  }

  return (
    <main className="mx-auto max-w-md px-4 pb-10 pt-3">
      <EnTeteAuth />

      {/* Carte qui chevauche le bandeau visuel */}
      <div
        className="relative z-10 -mt-10 rounded-[1.75rem] bg-white p-6 shadow-xl shadow-noir/10 ring-1 ring-black/5"
      >
        <h1 className="text-center text-xl font-extrabold text-noir">
          Ravi de vous revoir
        </h1>
        <p className="mt-1 text-center text-sm text-gris-fonce">
          Connectez-vous pour suivre vos commandes
        </p>

        {params.get("session") === "expiree" && (
          <p
            role="status"
            className="page-in mt-4 rounded-xl bg-dore/15 p-3 text-center text-sm font-medium text-noir"
          >
            Votre session d&apos;administration a expiré — reconnectez-vous.
          </p>
        )}

        <form onSubmit={onSubmit} className="mt-6 space-y-3.5">
          {etapeTotp ? (
            <>
              <p className="rounded-xl bg-vert/10 p-3 text-center text-sm text-gris-fonce">
                Compte protégé par double authentification —{" "}
                <span className="font-semibold text-noir">{email}</span>
              </p>
              <ChampAuth
                icone={ShieldCheck}
                type="text"
                required
                autoComplete="one-time-code"
                inputMode="numeric"
                value={codeTotp}
                onChange={(e) => {
                  setCodeTotp(e.target.value);
                  setErreur("");
                }}
                placeholder="Code à 6 chiffres ou code de secours"
              />
            </>
          ) : (
            <>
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
              <ChampAuth
                icone={Lock}
                motDePasse
                required
                autoComplete="current-password"
                value={motDePasse}
                onChange={(e) => {
                  setMotDePasse(e.target.value);
                  setErreur("");
                }}
                placeholder="Mot de passe"
              />
              <div className="text-right">
                <Link
                  href="/mot-de-passe-oublie"
                  className="text-xs font-medium text-gris-fonce underline-offset-4 transition hover:text-vert hover:underline"
                >
                  Mot de passe oublié ?
                </Link>
              </div>
            </>
          )}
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
                {etapeTotp ? "Vérification…" : "Connexion…"}
              </>
            ) : etapeTotp ? (
              "Vérifier le code"
            ) : (
              "Se connecter"
            )}
          </button>
          {etapeTotp && (
            <button
              type="button"
              onClick={() => {
                setEtapeTotp(false);
                setCodeTotp("");
                setErreur("");
              }}
              className="w-full text-center text-sm font-medium text-gris-fonce underline-offset-4 hover:underline"
            >
              Utiliser un autre compte
            </button>
          )}
        </form>
      </div>

      <p className="mt-5 text-center text-sm text-gris-fonce">
        Pas de compte ?{" "}
        <Link href="/inscription" className="font-semibold text-vert">
          Créer un compte
        </Link>
        <br />
        ou commandez directement, sans compte.
      </p>
    </main>
  );
}

export default function PageConnexion() {
  return (
    <Suspense>
      <FormulaireConnexion />
    </Suspense>
  );
}
