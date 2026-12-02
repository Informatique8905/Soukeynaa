import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/constants";

// Pages privées et techniques exclues de l'indexation — seules les pages
// publiques (accueil, produits, catégories, recherche, pages légales)
// doivent apparaître dans les résultats de recherche.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/api",
        "/compte",
        "/commandes",
        "/commande",
        "/commander",
        "/panier",
        "/favoris",
        "/connexion",
        "/inscription",
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
