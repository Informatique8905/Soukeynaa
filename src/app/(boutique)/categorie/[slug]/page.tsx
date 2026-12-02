import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { pageCategorie } from "@/lib/catalogue";
import { EnteteListe } from "@/components/boutique/EnteteListe";
import { PuceTri } from "@/components/boutique/PuceTri";
import { BarreRecherche } from "@/components/boutique/BarreRecherche";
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
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ tri?: string }>;
}) {
  const { slug } = await params;
  const { tri } = await searchParams;
  const page = await pageCategorie(slug);
  if (!page) notFound();
  const { categorie, enfants, produits } = page;
  const promos = await promotionsActives();

  // Tri côté mémoire : pageCategorie est en cache, l'ordre s'applique
  // après coup — nouveautés par défaut (ordre du cache), prix sinon.
  const liste =
    tri === "prix-asc" || tri === "prix-desc"
      ? [...produits].sort((a, b) => {
          const sgn = tri === "prix-asc" ? 1 : -1;
          return sgn * (prixAvecPromos(a, promos) - prixAvecPromos(b, promos));
        })
      : produits;

  const groupes = SECTIONS.map((s) => ({
    label: s.label,
    liste: liste.filter((p) => p.univers === s.u),
  })).filter((g) => g.liste.length > 0);
  // Une seule section remplie = grille simple, sans titre superflu.
  const sections = groupes.length > 1 ? groupes : [{ label: null, liste }];

  return (
    <main className="mx-auto max-w-7xl px-4 pb-6 pt-3">
      <EnteteListe titre={categorie.nom} compteur={produits.length}>
        <BarreRecherche compact />
      </EnteteListe>

      <div className="pilules-sticky no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto bg-blanc-casse/95 px-4 py-2 backdrop-blur">
          <PuceTri tri={tri ?? ""} />
          {enfants.map((c) => (
            <Link
              key={c.slug}
              href={`/categorie/${c.slug}${tri ? `?tri=${tri}` : ""}`}
              transitionTypes={["nav-forward"]}
              className="press shrink-0 rounded-full bg-white px-4 py-2 text-xs font-semibold text-noir ring-1 ring-black/10 transition hover:bg-vert-clair hover:text-vert"
            >
              {c.nom}
            </Link>
          ))}
      </div>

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
              className={`${g.label ? "mt-3" : "mt-5"} cascade grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5`}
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
