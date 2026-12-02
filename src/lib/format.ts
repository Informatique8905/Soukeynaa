export function fcfa(montant: number): string {
  return `${montant.toLocaleString("fr-FR")} FCFA`;
}

export function dateFr(d: Date | string | null | undefined): string {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function heureFr(d: Date | string | null | undefined): string {
  if (!d) return "—";
  return new Date(d).toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function dateHeureFr(d: Date | string | null | undefined): string {
  if (!d) return "—";
  return new Date(d).toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Durée compacte en français : « 3 j 4 h », « 5 h 12 min », « 8 min »,
 *  « 30 s » — sert aux comptes à rebours des promotions (boutique + admin). */
export function dureeTexte(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const j = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (j >= 1) return h > 0 ? `${j} j ${h} h` : `${j} j`;
  if (h >= 1) return m > 0 ? `${h} h ${m} min` : `${h} h`;
  if (m >= 1) return `${m} min`;
  return `${s} s`;
}

export function slugify(texte: string): string {
  return texte
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
