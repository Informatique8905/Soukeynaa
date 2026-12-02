import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { pageCategorie } from "@/lib/catalogue";
import { EnTetePage } from "@/components/boutique/EnTetePage";
import { EtatVide } from "@/components/motion/EtatVide";
import { prixAvecPromos, promotionsActives } from "@/lib/pricing";
import { ProductCard } from "@/components/boutique/ProductCard";
import type { Universe } from "@/lib/constants";

interface ImageJson {
  url?: string;
}

// Sections par public : dans une même catégorie (ex. Chaussures), le client
// repère tout de suite ce qui est pour femmes, hommes, enfants ou unisexe
// (CDC 4.5 — les accessoires sont portés par tous, 7.2 — navigation).
const SECTIONS: { u: Universe; label: string }[] = [
  { u: "femmes", label: "Femmes" },
  { u: "hommes", label: "Hommes" },
  { u: "enfants", label: "Enfants" },
  { u: "accessoires", label: "Accessoires" },
];

// Titre/description par catégorie — pageCategorie est en cache, pas de
// requête supplémentaire. Catégorie non publiée → pas de métadonnées.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = await pageCategorie(slug);
  if (!page) return { title: "Catégorie introuvable" };
  return {
    title: page.categorie.nom,
    description: `${page.categorie.nom} — découvrez la sélection SOUKEYNA à Abidjan (${page.produits.length} article${page.produits.length > 1 ? "s" : ""}).`,
    alternates: { canonical: `/categorie/${page.categorie.slug}` },
  };
}

export default async function CategoriePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = await pageCategorie(slug);
  if (!page) notFound();
  const { categorie, enfants, produits } = page;
  const promos = await promotionsActives();

  const groupes = SECTIONS.map((s) => ({
    label: s.label,
    liste: produits.filter((p) => p.univers === s.u),
  })).filter((g) => g.liste.length > 0);
  // Une seule section remplie = grille simple, sans titre superflu.
  const sections = groupes.length > 1 ? groupes : [{ label: null, liste: produits }];

  return (
    <main className="mx-auto max-w-7xl px-4 py-6">
      <EnTetePage
        titre={categorie.nom}
        compteur={produits.length}
        ariane={[{ href: "/", label: "Accueil" }]}
        puces={enfants.map((c) => ({ href: `/categorie/${c.slug}`, label: c.nom }))}
      />

      {produits.length === 0 ? (
        <EtatVide
          dessin="boite"
          titre="Aucun produit dans cette catégorie"
          texte="Explorez les autres catégories en attendant."
          action={{ href: "/", label: "Retour à l'accueil" }}
        />
      ) : (
        sections.map((g, i) => (
          <section key={g.label ?? "unique"}>
            {g.label && (
              <h2
                className={`${i === 0 ? "mt-5" : "mt-9"} font-display text-xl font-bold tracking-tight text-noir`}
              >
                {g.label}
                <span className="ml-2 text-sm font-semibold text-gris-fonce">
                  {g.liste.length}
                </span>
              </h2>
            )}
            <div
              className={`${g.label ? "mt-3" : "mt-5"} grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5`}
            >
              {g.liste.map((p) => {
                const prix = prixAvecPromos(p, promos);
                return (
                  <ProductCard
                    key={p.id}
                    p={{
                      id: p.id,
                      slug: p.slug,
                      nom: p.nom,
                      prix: p.prix,
                      stock: p.aVariantes ? undefined : p.stock,
                      aVariantes: p.aVariantes,
                      prixAffiche: prix,
                      image: (p.images as ImageJson[])?.[0]?.url ?? null,
                      enPromo: prix < p.prix,
                    }}
                  />
                );
              })}
            </div>
          </section>
        ))
      )}
    </main>
  );
}
