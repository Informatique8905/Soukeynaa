"use client";

import { useEffect, useState } from "react";
import { dureeTexte } from "@/lib/format";

/** Compte à rebours vers la fin d'une promotion — dynamique : rafraîchi
 *  toutes les 30 s, puis chaque seconde sous la dernière heure (urgence).
 *  null côté serveur et une fois l'échéance passée (pas de mismatch
 *  d'hydratation : le temps n'existe que côté client). */
export function CompteRebours({
  fin,
  prefixe = "Fin dans",
  className,
}: {
  fin: string;
  prefixe?: string;
  className?: string;
}) {
  const [ms, setMs] = useState<number | null>(null);
  const urgent = ms !== null && ms <= 3_600_000;

  useEffect(() => {
    const maj = () => setMs(new Date(fin).getTime() - Date.now());
    maj();
    const t = setInterval(maj, urgent ? 1000 : 30_000);
    return () => clearInterval(t);
  }, [fin, urgent]);

  if (ms === null || ms <= 0) return null;
  return (
    <span className={className}>
      {prefixe} {dureeTexte(ms)}
    </span>
  );
}
