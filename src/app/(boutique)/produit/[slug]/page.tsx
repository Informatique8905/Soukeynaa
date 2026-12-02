import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { produitParSlug, similairesProduit } from "@/lib/catalogue";
import { prixAvecPromos, prixEffectif, promoDe, promotionsActives } from "@/lib/pricing";
import { CompteRebours } from "@/components/boutique/CompteRebours";
import { SITE_URL } from "@/lib/constants";
import { ProductCard } from "@/components/boutique/ProductCard";
import { FicheProduit } from "@/components/boutique/FicheProduit";

interface ImageJson {
  url?: string;
  alt?: string;
}

// Aperçu de partage (WhatsApp, Facebook…) : nom, extrait et photo du produit.
// produitParSlug est mis en cache — pas de requête supplémentaire.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const produit = await produitParSlug(slug);
  if (!produit) return { title: "Produit introuvable" };
  const image = (produit.images as ImageJson[])?.[0]?.url;
  const description =
    produit.description.slice(0, 160) ||
    `${produit.nom} — ${produit.categorie.nom} chez SOUKEYNA, Abidjan`;
  return {
    title: produit.nom,
    description,
    alternates: { canonical: `/produit/${produit.slug}` },
    openGraph: {
      title: produit.nom,
      description,
      type: "website",
      images: image ? [{ url: image, alt: produit.nom }] : undefined,
    },
  };
}

export default async function ProduitPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const produit = await produitParSlug(slug);
  if (!produit) notFound();

  const [prix, promos, candidats] = await Promise.all([
    prixEffectif(produit),
    promotionsActives(),
    similairesProduit(produit.categorieId, produit.id),
  ]);
  // Le mê public d'abord : un client qui regarde un article
  // femme voit en priorié les autres articles pour femmes.
  const similaires = candidats
    .sort(
      (a, b) =>
        Number(b.univers === produit.univers) - Number(a.univers === produit.univers)
    )
    .slice(0, 10);

  // Données structurées schema.org : fiche enrichie (prix, stock) dans
  // les résultats Google. XOF = code ISO du franc CFA.
  const enStock = produit.aVariantes
    ? produit.variantes.some((v) => v.stock > 0)
    : produit.stock > 0;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: produit.nom,
    image: (produit.images as ImageJson[]).map((i) => i.url).filter(Boolean),
    description: produit.description.slice(0, 300) || produit.nom,
    brand: { "@type": "Brand", name: "SOUKEYNA" },
    category: produit.categorie.nom,
    offers: {
      "@type": "Offer",
      url: `${SITE_URL}/produit/${produit.slug}`,
      priceCurrency: "XOF",
      price: prix,
      availability: enStock
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
    },
  };

  // Promotion à l'honneur : nom + compte à rebours si elle porte le prix
  const promo = promoDe(produit, promos);

  return (
    <main className="motion-safe:animate-entree">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <nav
        aria-label="Fil d'Ariane"
        className="mx-auto flex max-w-7xl items-center gap-1 px-4 pt-4 text-xs text-gris-fonce"
      >
        <Link href="/" transitionTypes={["nav-back"]} className="transition hover:text-vert">
          Accueil
        </Link>
        <span aria-hidden="true">›</span>
        <Link
          href={`/categorie/${produit.categorie.slug}`}
          transitionTypes={["nav-back"]}
          className="transition hover:text-vert"
        >
          {produit.categorie.nom}
        </Link>
        {promo && (
          <span className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full bg-bordeaux px-3 py-1.5 text-[11px] font-bold text-white shadow-sm">
            {promo.nom}
            <span aria-hidden>·</span>
            <CompteRebours fin={promo.fin.toISOString()} prefixe="fin dans" />
          </span>
        )}
      </nav>

      <FicheProduit
        produitId={produit.id}
        nom={produit.nom}
        description={produit.description}
        categorie={produit.categorie.nom}
        prix={prix}
        prixBase={produit.prix}
        images={(produit.images as ImageJson[]) ?? []}
        aVariantes={produit.aVariantes}
        stock={produit.stock}
        promoTexte={promo ? `Promo : ${promo.nom}` : undefined}
        variantes={produit.variantes.map((v) => ({
          id: v.id,
          taille: v.taille,
          couleur: v.couleur,
          stock: v.stock,
        }))}
      />

      {similaires.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-10">
          <h2 className="font-display text-xl font-bold tracking-tight text-noir">
            Dans la mê catégorie
          </h2>
          <div className="mt-3 cascade grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {similaires.map((p) => {
              const px = prixAvecPromos(p, promos);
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
                    prixAffiche: px,
                    image: (p.images as ImageJson[])?.[0]?.url ?? null,
                    enPromo: px < p.prix,
                  }}
                />
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
}
