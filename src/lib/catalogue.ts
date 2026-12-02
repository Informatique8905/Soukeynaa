import { unstable_cache } from "next/cache";
import { getPrisma } from "@/lib/db";

// Lectures catalogue cachées entre requêtes — l'accueil, les catégories
// et les fiches produit refont auparavant les mêmes requêtes à chaque
// visiteur. Tags "catalogue"/"communes" invalidés par les mutations
// admin (produits, catégories, promotions, communes) et par le cycle de
// vie des commandes (stock réservé/restitué) ; revalidate 5 min en
// filet de sécurité si un point de mutation est manqué.

const CATALOGUE: { tags: string[]; revalidate: number } = {
  tags: ["catalogue"],
  revalidate: 300,
};
const COMMUNES: { tags: string[]; revalidate: number } = {
  tags: ["communes"],
  revalidate: 300,
};

/** Cartes catégories de l'accueil (8 premières + image du dernier produit). */
export const categoriesAccueil = unstable_cache(
  () =>
    getPrisma().category.findMany({
      where: { parentId: null, active: true },
      orderBy: { ordre: "asc" },
      take: 8,
      include: {
        produits: {
          where: { statut: "publie" },
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { images: true },
        },
      },
    }),
  ["categories-accueil"],
  CATALOGUE
);

/** Les 4 nouveautés de l'accueil. */
export const nouveautesAccueil = unstable_cache(
  () =>
    getPrisma().product.findMany({
      where: { statut: "publie" },
      orderBy: { createdAt: "desc" },
      take: 4,
    }),
  ["nouveautes-accueil"],
  CATALOGUE
);

/** Produits en prix réduit de l'accueil (bannière + strip promos). */
export const promosAccueil = unstable_cache(
  () =>
    getPrisma().product.findMany({
      where: { statut: "publie", prixReduit: { not: null } },
      orderBy: { updatedAt: "desc" },
      take: 20,
      include: { categorie: { select: { nom: true } } },
    }),
  ["promos-accueil"],
  CATALOGUE
);

/** Page catégorie : catégorie + sous-catégories + produits (toutes
 *  variantes confondues, groupés par univers côté page). null si la
 *  catégorie n'existe pas ou est inactive. */
export const pageCategorie = unstable_cache(
  async (slug: string) => {
    const prisma = getPrisma();
    const categorie = await prisma.category.findUnique({ where: { slug } });
    if (!categorie || !categorie.active) return null;

    const enfants = await prisma.category.findMany({
      where: { parentId: categorie.id, active: true },
      orderBy: { ordre: "asc" },
    });
    const catIds = [categorie.id, ...enfants.map((e) => e.id)];

    const produits = await prisma.product.findMany({
      where: { statut: "publie", categorieId: { in: catIds } },
      orderBy: { createdAt: "desc" },
    });
    return { categorie, enfants, produits };
  },
  ["page-categorie"],
  CATALOGUE
);

/** Fiche produit + variantes + sa catégorie. null si absent ou non publié. */
export const produitParSlug = unstable_cache(
  async (slug: string) => {
    const produit = await getPrisma().product.findUnique({
      where: { slug },
      include: { variantes: { orderBy: { id: "asc" } }, categorie: true },
    });
    return produit && produit.statut === "publie" ? produit : null;
  },
  ["produit-slug"],
  CATALOGUE
);

/** Candidats « produits similaires » (même catégorie, tri univers côté page). */
export const similairesProduit = unstable_cache(
  (categorieId: number, produitId: number) =>
    getPrisma().product.findMany({
      where: {
        statut: "publie",
        categorieId,
        id: { not: produitId },
      },
      orderBy: { createdAt: "desc" },
      take: 12,
    }),
  ["similaires-produit"],
  CATALOGUE
);

/** Communes actives (checkout, adresses) — tag séparé : le catalogue
 *  produit n'a rien à voir. */
export const communesActives = unstable_cache(
  () =>
    getPrisma().commune.findMany({
      where: { active: true },
      orderBy: { ordre: "asc" },
    }),
  ["communes-actives"],
  COMMUNES
);
