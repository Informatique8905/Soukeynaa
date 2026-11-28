import { unstable_cache } from "next/cache";
import { getPrisma } from "@/lib/db";

// Paramètres boutique — ligne unique `cle = "boutique"` (décision D11).
// Cachée entre requêtes (change rarement, lue sur quasiment chaque
// page) ; enregistrerParametres invalide via updateTag("settings").
// L'upsert de secours s'exécute sur un cache miss : auto-réparation si
// la base a été remise à zéro.
export const getSettings = unstable_cache(
  async () =>
    getPrisma().settings.upsert({
      where: { cle: "boutique" },
      update: {},
      create: { cle: "boutique" },
    }),
  ["settings"],
  { tags: ["settings"], revalidate: 3600 }
);

export interface Banniere {
  url: string;
  publicId?: string;
  titre?: string;
  lien?: string;
  ordre?: number;
}

export function bannieresDe(settings: { bannieres: unknown }): Banniere[] {
  const b = settings.bannieres as Banniere[] | null;
  if (!Array.isArray(b)) return [];
  return b
    .filter((x) => x && typeof x.url === "string" && x.url.length > 0)
    .sort((a, b) => (a.ordre ?? 0) - (b.ordre ?? 0));
}
