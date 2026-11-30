"use client";

import { useState, useTransition } from "react";
import { ShieldCheck, ShieldOff, KeyRound, Copy, Check } from "lucide-react";
import { bouton, champ } from "@/components/admin/ui";
import {
  activerTotp,
  desactiverTotp,
  preparerTotp,
  regenererCodesSecours,
} from "./actions";

type Etape = "inactif" | "enrolement" | "codes" | "desactivation" | "regeneration";

export function GestionTotp({
  actif: actifInitial,
  nbCodes: nbCodesInitial,
}: {
  actif: boolean;
  nbCodes: number;
}) {
  const [actif, setActif] = useState(actifInitial);
  const [nbCodes, setNbCodes] = useState(nbCodesInitial);
  const [etape, setEtape] = useState<Etape>("inactif");
  const [secret, setSecret] = useState("");
  const [qr, setQr] = useState("");
  const [code, setCode] = useState("");
  const [codes, setCodes] = useState<string[]>([]);
  const [erreur, setErreur] = useState("");
  const [copie, setCopie] = useState(false);
  const [pending, start] = useTransition();

  function lancerEnrolement() {
    setErreur("");
    start(async () => {
      const r = await preparerTotp();
      if ("erreur" in r) {
        setErreur(r.erreur);
        return;
      }
      setSecret(r.secret);
      setQr(r.qr);
      setCode("");
      setEtape("enrolement");
    });
  }

  function confirmerActivation() {
    setErreur("");
    start(async () => {
      const r = await activerTotp(code);
      if ("erreur" in r) {
        setErreur(r.erreur);
        return;
      }
      setCodes(r.codes);
      setNbCodes(r.codes.length);
      setActif(true);
      setEtape("codes");
      setCode("");
    });
  }

  function confirmerDesactivation() {
    setErreur("");
    start(async () => {
      const r = await desactiverTotp(code);
      if ("erreur" in r) {
        setErreur(r.erreur);
        return;
      }
      setActif(false);
      setNbCodes(0);
      setEtape("inactif");
      setCode("");
    });
  }

  function confirmerRegeneration() {
    setErreur("");
    start(async () => {
      const r = await regenererCodesSecours(code);
      if ("erreur" in r) {
        setErreur(r.erreur);
        return;
      }
      setCodes(r.codes);
      setNbCodes(r.codes.length);
      setEtape("codes");
      setCode("");
    });
  }

  async function copierCodes() {
    await navigator.clipboard.writeText(codes.join("\n"));
    setCopie(true);
    setTimeout(() => setCopie(false), 2000);
  }

  // ===== Codes de secours affichés une seule fois =====
  if (etape === "codes") {
    return (
      <div className="space-y-4">
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">
            Codes de secours — conservez-les en lieu sûr
          </p>
          <p className="mt-1">
            Ils ne seront <strong>plus jamais affichés</strong>. Chacun ne peut
            servir qu&apos;une fois, si vous perdez votre téléphone.
          </p>
        </div>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {codes.map((c) => (
            <li
              key={c}
              className="rounded-lg border border-border bg-muted/50 px-3 py-2 text-center font-mono text-sm tracking-wider"
            >
              {c}
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={copierCodes} className={bouton("secondaire")}>
            {copie ? <Check /> : <Copy />}
            {copie ? "Copié !" : "Copier les codes"}
          </button>
          <button
            type="button"
            onClick={() => setEtape("inactif")}
            className={bouton("primaire")}
          >
            J&apos;ai sauvegardé mes codes
          </button>
        </div>
      </div>
    );
  }

  // ===== Enrôlement : QR + premier code =====
  if (etape === "enrolement") {
    return (
      <div className="space-y-4">
        <ol className="list-decimal space-y-1.5 pl-5 text-sm text-muted-foreground">
          <li>
            Ouvrez votre application d&apos;authentification et scannez ce QR
            code (ou saisissez la clé manuellement).
          </li>
          <li>Entrez le code à 6 chiffres affiché par l&apos;application.</li>
        </ol>
        <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-muted/40 p-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt="QR code d'enrôlement 2FA" className="rounded-lg" />
          <p className="text-center font-mono text-xs tracking-widest text-muted-foreground">
            Clé manuelle : <span className="select-all">{secret}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => {
              setCode(e.target.value.replace(/\D/g, ""));
              setErreur("");
            }}
            placeholder="Code à 6 chiffres"
            className={`${champ} w-44 font-mono tracking-widest`}
          />
          <button
            type="button"
            disabled={pending || code.length !== 6}
            onClick={confirmerActivation}
            className={bouton("primaire")}
          >
            Activer la 2FA
          </button>
          <button
            type="button"
            onClick={() => setEtape("inactif")}
            className={bouton("fantome")}
          >
            Annuler
          </button>
        </div>
        {erreur && <p className="text-sm text-destructive">{erreur}</p>}
      </div>
    );
  }

  // ===== Désactivation / régénération : un code courant exigé =====
  if (etape === "desactivation" || etape === "regeneration") {
    const desactiver = etape === "desactivation";
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          {desactiver
            ? "Entrez un code TOTP courant ou un code de secours pour confirmer la désactivation."
            : "Entrez un code TOTP courant pour régénérer les codes de secours (les anciens seront invalidés)."}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            autoComplete="one-time-code"
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              setErreur("");
            }}
            placeholder="Code à 6 chiffres ou code de secours"
            className={`${champ} w-64 font-mono tracking-widest`}
          />
          <button
            type="button"
            disabled={pending || !code.trim()}
            onClick={desactiver ? confirmerDesactivation : confirmerRegeneration}
            className={bouton(desactiver ? "danger" : "primaire")}
          >
            {desactiver ? "Désactiver la 2FA" : "Régénérer les codes"}
          </button>
          <button
            type="button"
            onClick={() => {
              setEtape("inactif");
              setCode("");
              setErreur("");
            }}
            className={bouton("fantome")}
          >
            Annuler
          </button>
        </div>
        {erreur && <p className="text-sm text-destructive">{erreur}</p>}
      </div>
    );
  }

  // ===== État stable : activée ou non =====
  return (
    <div className="space-y-4">
      <div
        className={`flex items-center gap-3 rounded-lg border p-4 ${
          actif
            ? "border-emerald-300 bg-emerald-50 text-emerald-900"
            : "border-amber-300 bg-amber-50 text-amber-900"
        }`}
      >
        {actif ? <ShieldCheck className="size-5" /> : <ShieldOff className="size-5" />}
        <div className="text-sm">
          <p className="font-semibold">
            {actif ? "2FA activée" : "2FA non activée"}
          </p>
          <p>
            {actif
              ? `Un code à 6 chiffres est exigé à chaque connexion. ${nbCodes} code(s) de secours restant(s).`
              : "Votre compte admin n'est protégé que par son mot de passe."}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {actif ? (
          <>
            <button
              type="button"
              onClick={() => setEtape("regeneration")}
              className={bouton("secondaire")}
            >
              <KeyRound />
              Régénérer les codes de secours
            </button>
            <button
              type="button"
              onClick={() => setEtape("desactivation")}
              className={bouton("danger")}
            >
              <ShieldOff />
              Désactiver la 2FA
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={pending}
            onClick={lancerEnrolement}
            className={bouton("primaire")}
          >
            <ShieldCheck />
            Activer la 2FA
          </button>
        )}
      </div>
      {erreur && <p className="text-sm text-destructive">{erreur}</p>}
    </div>
  );
}
