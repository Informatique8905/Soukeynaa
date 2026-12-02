import { unstable_cache } from "next/cache";
import { getPrisma } from "@/lib/db";
import type { Product, ProductVariant, Prisma } from "@/generated/prisma/client";

type Db = Prisma.TransactionClient | ReturnType<typeof getPrisma>;

// Promotions en cours — cachées entre requêtes (tag "catalogue",
// invalidé par les mutations promotions ; revalidate 5 min en filet de
// sécurité : une promo au début/fin planifié peut apparaître avec ce
// décalage maximum). Hors cache : appels passant un client (tx), qui
// exigent la donnée fraîche de la transaction.
const promosActivesCache = unstable_cache(
  async () => {
    const now = new Date();
    return getPrisma().promotion.findMany({
      where: { active: true, debut: { lte: now }, fin: { gte: now } },
      select: {
        id: true,
        nom: true,
        type: true,
        valeur: true,
        portee: true,
        produitIds: true,
        categorieIds: true,
        fin: true,
      },
    });
  },
  ["promotions-actives"],
  { tags: ["catalogue"], revalidate: 300 }
);

// Catégories du produit : principale + secondaires (stockées dans
// caracteristiques.categoriesSupp). Une promo « par catégorie »
// s'applique dès que l'une d'elles est ciblée.
export function categoriesDe(produit: {
  categorieId: number;
  caracteristiques?: unknown;
}): number[] {
  const supp = (
    produit.caracteristiques as { categoriesSupp?: unknown } | null
  )?.categoriesSupp;
  return [
    produit.categorieId,
    ...(Array.isArray(supp)
      ? supp.filter((x): x is number => typeof x === "number")
      : []),
  ];
}

// Prix effectif TOUJOURS recalculé côté serveur (CDC 6.6)
// Ordre : prixReduit variante > prixReduit produit > meilleure promotion active
export async function prixEffectif(
  produit: Product,
  variante?: ProductVariant | null,
  db?: Db
): Promise<number> {
  const base = produit.prix;
  if (variante?.prixReduit != null) return variante.prixReduit;
  if (produit.prixReduit != null) return produit.prixReduit;

  const promos = db
    ? await promotionsActives(db)
    : await promosActivesCache();
  const applicables = promos.filter(
    (p) =>
      (p.portee === "produits" && p.produitIds.includes(produit.id)) ||
      (p.portee === "categories" &&
        categoriesDe(produit).some((c) => p.categorieIds.includes(c)))
  );

  let meilleur = base;
  for (const p of applicables) {
    const reduit =
      p.type === "pourcentage"
        ? Math.round(base * (1 - p.valeur / 100))
        : base - p.valeur;
    if (reduit < meilleur && reduit >= 0) meilleur = reduit;
  }
  return meilleur;
}

// ===== Variante batch : une seule requête promo par page, calcul en mémoire =====

export type PromoActive = Awaited<ReturnType<typeof promotionsActives>>[number];

/** Toutes les promotions en cours — une seule requête à réutiliser pour toute la page. */
export async function promotionsActives(db?: Db) {
  if (!db) {
    const promos = await promosActivesCache();
    // unstable_cache sérialise en JSON : fin revient en chaîne ISO —
    // conversion en Date pour que p.fin.toISOString() reste possible.
    return promos.map((p) => ({
      ...p,
      fin: new Date(p.fin as unknown as string),
    }));
  }
  const now = new Date();
  return db.promotion.findMany({
    where: { active: true, debut: { lte: now }, fin: { gte: now } },
    select: {
      id: true,
      nom: true,
      type: true,
      valeur: true,
      portee: true,
      produitIds: true,
      categorieIds: true,
      fin: true,
    },
  });
}

/** Promotion qui donne le meilleur prix au produit — null si son
 *  prixReduit (ou le prix de base) gagne. Même arbitrage que prixAvecPromos :
 *  permet d'afficher le nom de la promo et sa date de fin (compte à rebours). */
export function promoDe(
  produit: {
    id: number;
    prix: number;
    prixReduit: number | null;
    categorieId: number;
    caracteristiques?: unknown;
  },
  promos: PromoActive[]
): PromoActive | null {
  if (produit.prixReduit != null) return null;
  let meilleure: PromoActive | null = null;
  let meilleur = produit.prix;
  for (const p of promos) {
    const concerne =
      (p.portee === "produits" && p.produitIds.includes(produit.id)) ||
      (p.portee === "categories" &&
        categoriesDe(produit).some((c) => p.categorieIds.includes(c)));
    if (!concerne) continue;
    const reduit =
      p.type === "pourcentage"
        ? Math.round(produit.prix * (1 - p.valeur / 100))
        : produit.prix - p.valeur;
    if (reduit < meilleur && reduit >= 0) {
      meilleur = reduit;
      meilleure = p;
    }
  }
  return meilleure;
}

/** IDs de produits et de catégories couverts par des promos — pour les
 *  requêtes « produits en promotion » (accueil, recherche). */
export function ciblesPromos(promos: PromoActive[]) {
  return {
    produitIds: promos
      .filter((p) => p.portee === "produits")
      .flatMap((p) => p.produitIds),
    categorieIds: promos
      .filter((p) => p.portee === "categories")
      .flatMap((p) => p.categorieIds),
  };
}

/** Même règle que prixEffectif mais sans requête : la liste des promos est fournie. */
export function prixAvecPromos(
  produit: {
    id: number;
    prix: number;
    prixReduit: number | null;
    categorieId: number;
    caracteristiques?: unknown;
  },
  promos: PromoActive[],
  variante?: { prixReduit: number | null } | null
): number {
  if (variante?.prixReduit != null) return variante.prixReduit;
  if (produit.prixReduit != null) return produit.prixReduit;

  let meilleur = produit.prix;
  for (const p of promos) {
    const concerne =
      (p.portee === "produits" && p.produitIds.includes(produit.id)) ||
      (p.portee === "categories" &&
        categoriesDe(produit).some((c) => p.categorieIds.includes(c)));
    if (!concerne) continue;
    const reduit =
      p.type === "pourcentage"
        ? Math.round(produit.prix * (1 - p.valeur / 100))
        : produit.prix - p.valeur;
    if (reduit < meilleur && reduit >= 0) meilleur = reduit;
  }
  return meilleur;
}

// Stock disponible selon le produit (simple ou variante)
export function stockDisponible(
  produit: Pick<Product, "aVariantes" | "stock">,
  variante?: Pick<ProductVariant, "stock"> | null
): number {
  return produit.aVariantes ? (variante?.stock ?? 0) : produit.stock;
}
