import { unstable_cache } from "next/cache";
import { getPrisma } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";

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

// Catégorie visible côté boutique : active ET (racine OU parent actif) —
// désactiver une catégorie masque toute sa sous-arborescence et les
// produits qui s'y rattachent, partout où ils auraient pu remonter.
export const CATEGORIE_PUBLIQUE = {
  active: true,
  OR: [{ parentId: null }, { parent: { active: true } }],
};

// L'univers jouets est volontairement absent de l'accueil : il reste
// accessible par la recherche et sa catégorie, sans occuper les mises en
// avant éditoriales. La vérification porte aussi sur le parent car les
// produits peuvent être rangés dans une sous-catégorie de « Jouets ».
const EXCLUSION_JOUETS = {
  NOT: {
    OR: [
      { nom: { contains: "jouet", mode: "insensitive" as const } },
      { slug: { contains: "jouet", mode: "insensitive" as const } },
      { parent: { nom: { contains: "jouet", mode: "insensitive" as const } } },
      { parent: { slug: { contains: "jouet", mode: "insensitive" as const } } },
    ],
  },
};
const CATEGORIE_ACCUEIL = { ...CATEGORIE_PUBLIQUE, ...EXCLUSION_JOUETS };

/** Catégories de l'accueil (8 premières). Une catégorie racine n'apparaît
 *  qu'une fois « publiée » par l'admin : active ET (photo dédiée OU au
 *  moins un produit publié — directement ou via une de ses sous-catégories). */
export const categoriesAccueil = unstable_cache(
  () =>
    getPrisma().category.findMany({
      where: {
        parentId: null,
        active: true,
        ...EXCLUSION_JOUETS,
        OR: [
          { image: { not: Prisma.DbNull } },
          { produits: { some: { statut: "publie" } } },
          {
            enfants: {
              some: {
                active: true,
                produits: { some: { statut: "publie" } },
              },
            },
          },
        ],
      },
      orderBy: { ordre: "asc" },
      take: 8,
      select: { slug: true, nom: true },
    }),
  ["categories-accueil"],
  CATALOGUE
);

/** Nouveautés candidates de l'accueil — un peu plus que les 4 affichées
 *  afin de compléter la sélection sans dupliquer les offres du moment. */
export const nouveautesAccueil = unstable_cache(
  () =>
    getPrisma().product.findMany({
      where: { statut: "publie", categorie: CATEGORIE_ACCUEIL },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { categorie: { select: { nom: true } } },
    }),
  ["nouveautes-accueil"],
  CATALOGUE
);

/** Produits en prix réduit de l'accueil (bannière + strip promos). */
export const promosAccueil = unstable_cache(
  async () => {
    const prisma = getPrisma();
    const now = new Date();
    // Produits en prixReduit OU ciblés par une promotion en cours
    // (directement, via leur catégorie ou une catégorie secondaire) —
    // sinon une promo datée serait invisible sur l'accueil.
    const promos = await prisma.promotion.findMany({
      where: { active: true, debut: { lte: now }, fin: { gte: now } },
      select: { portee: true, produitIds: true, categorieIds: true },
    });
    const produitIds = promos
      .filter((p) => p.portee === "produits")
      .flatMap((p) => p.produitIds);
    const categorieIds = promos
      .filter((p) => p.portee === "categories")
      .flatMap((p) => p.categorieIds);
    return prisma.product.findMany({
      where: {
        statut: "publie",
        categorie: CATEGORIE_ACCUEIL,
        AND: [
          {
            OR: [
              { prixReduit: { not: null } },
              ...(produitIds.length ? [{ id: { in: produitIds } }] : []),
              ...(categorieIds.length
                ? [{ categorieId: { in: categorieIds } }]
                : []),
              // Catégories secondaires (caracteristiques.categoriesSupp)
              ...categorieIds.map((id) => ({
                caracteristiques: {
                  path: ["categoriesSupp"],
                  array_contains: [id],
                },
              })),
            ],
          },
        ],
      },
      orderBy: { updatedAt: "desc" },
      take: 20,
      include: { categorie: { select: { nom: true } } },
    });
  },
  ["promos-accueil"],
  CATALOGUE
);

/** Page catégorie : catégorie + sous-catégories + produits (toutes
 *  variantes confondues, groupés par univers côté page). null si la
 *  catégorie n'existe pas ou est inactive. */
export const pageCategorie = unstable_cache(
  async (slug: string) => {
    const prisma = getPrisma();
    const categorie = await prisma.category.findUnique({
      where: { slug },
      include: { parent: { select: { active: true } } },
    });
    // Inactive, ou parent désactivé : la sous-arborescence est masquée
    if (
      !categorie?.active ||
      (categorie.parentId != null && categorie.parent?.active === false)
    )
      return null;

    const enfants = await prisma.category.findMany({
      where: { parentId: categorie.id, active: true },
      orderBy: { ordre: "asc" },
    });
    const catIds = [categorie.id, ...enfants.map((e) => e.id)];

    // Catégorie principale OU secondaire : un produit rangé dans deux
    // catégories apparaît sur la page de chacune
    const produits = await prisma.product.findMany({
      where: {
        statut: "publie",
        OR: [
          { categorieId: { in: catIds } },
          ...catIds.map((id) => ({
            caracteristiques: {
              path: ["categoriesSupp"],
              array_contains: [id],
            },
          })),
        ],
      },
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
      include: {
        variantes: { orderBy: { id: "asc" } },
        categorie: { include: { parent: { select: { active: true } } } },
      },
    });
    // Produit masqué si sa catégorie (ou son parent) n'est pas publiée
    const visible =
      produit?.categorie.active &&
      (produit.categorie.parentId == null || produit.categorie.parent?.active);
    return produit && produit.statut === "publie" && visible ? produit : null;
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
        categorie: CATEGORIE_PUBLIQUE,
        id: { not: produitId },
        OR: [
          { categorieId },
          {
            caracteristiques: {
              path: ["categoriesSupp"],
              array_contains: [categorieId],
            },
          },
        ],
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
