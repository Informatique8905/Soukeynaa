import type { MetadataRoute } from "next";
import { getPrisma } from "@/lib/db";
import { CATEGORIE_PUBLIQUE } from "@/lib/catalogue";
import { SITE_URL } from "@/lib/constants";

// Rendu au runtime, pas au build : postgres.railway.internal n'est joignable
// que depuis le réseau privé une fois l'app démarrée — le pré-rendu statique
// échouerait au build (P1001). Bonus : le plan reflète toujours le catalogue.
export const dynamic = "force-dynamic";

// Plan du site : pages fixes + fiches produits + catégories publiées.
// Les produits dont la catégorie n'est pas publiée sont exclus (même
// règle que la boutique) — une URL indexée qui répondrait 404 nuit au SEO.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const prisma = getPrisma();
  const [produits, categories] = await Promise.all([
    prisma.product.findMany({
      where: { statut: "publie", categorie: CATEGORIE_PUBLIQUE },
      select: { slug: true, updatedAt: true },
    }),
    prisma.category.findMany({
      where: CATEGORIE_PUBLIQUE,
      select: { slug: true, updatedAt: true },
    }),
  ]);

  const statiques: MetadataRoute.Sitemap = [
    { url: SITE_URL, changeFrequency: "daily", priority: 1 },
    {
      url: `${SITE_URL}/recherche`,
      changeFrequency: "daily",
      priority: 0.7,
    },
    {
      url: `${SITE_URL}/livraison-retours`,
      changeFrequency: "monthly",
      priority: 0.3,
    },
    {
      url: `${SITE_URL}/cgv`,
      changeFrequency: "yearly",
      priority: 0.2,
    },
    {
      url: `${SITE_URL}/confidentialite`,
      changeFrequency: "yearly",
      priority: 0.2,
    },
    {
      url: `${SITE_URL}/mentions-legales`,
      changeFrequency: "yearly",
      priority: 0.2,
    },
  ];

  return [
    ...statiques,
    ...categories.map((c) => ({
      url: `${SITE_URL}/categorie/${c.slug}`,
      lastModified: c.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...produits.map((p) => ({
      url: `${SITE_URL}/produit/${p.slug}`,
      lastModified: p.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.9,
    })),
  ];
}
