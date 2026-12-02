import Link from "next/link";
import { HeroPromo } from "@/components/boutique/HeroPromo";
import {
  categoriesAccueil,
  nouveautesAccueil,
  promosAccueil,
} from "@/lib/catalogue";
import { prixAvecPromos, promoDe, promotionsActives, type PromoActive } from "@/lib/pricing";
import { bannieresDe, getSettings } from "@/lib/settings";
import { cloud } from "@/lib/image";
import { auth } from "@/auth";
import { ProductCard, type CarteProduit } from "@/components/boutique/ProductCard";
import { DealCard } from "@/components/boutique/DealCard";
import { PiluleRecherche } from "@/components/boutique/PiluleRecherche";
import { CarrouselBannieres } from "@/components/boutique/CarrouselBannieres";

interface ImageJson {
  url?: string;
  alt?: string;
}

type ProduitBase = {
  id: number;
  slug: string;
  nom: string;
  prix: number;
  prixReduit: number | null;
  images: unknown;
  categorieId: number;
  categorie?: { nom: string } | null;
  stock: number;
  aVariantes: boolean;
};

const ENTREES_PUBLICS = [
  { u: "femmes", label: "Femmes" },
  { u: "hommes", label: "Hommes" },
  { u: "enfants", label: "Enfants" },
  { u: "accessoires", label: "Accessoires" },
] as const;

function versCartes(
  produits: ProduitBase[],
  promos: PromoActive[]
): CarteProduit[] {
  return produits.map((p) => {
    const prix = prixAvecPromos(p, promos);
    const promo = promoDe(p, promos);
    return {
      id: p.id,
      slug: p.slug,
      nom: p.nom,
      prix: p.prix,
      stock: p.aVariantes ? undefined : p.stock,
      prixAffiche: prix,
      image: (p.images as ImageJson[])?.[0]?.url ?? null,
      aVariantes: p.aVariantes,
      categorie: p.categorie?.nom ?? null,
      enPromo: prix < p.prix,
      finPromo: promo?.fin.toISOString() ?? null,
      nomPromo: promo?.nom ?? null,
    };
  });
}

export default async function Accueil() {
  const [session, categories, nouveautes, promos, actives, settings] =
    await Promise.all([
    auth(),
    categoriesAccueil(),
    nouveautesAccueil(),
    promosAccueil(),
    promotionsActives(),
    getSettings(),
  ]);

  const prenom = session?.user?.name?.split(" ")[0] ?? null;
  const salutation = new Date().getHours() >= 18 ? "Bonsoir," : "Bonjour,";

  // Un produit ciblé par une promo dont le prix ne baisse pas réellement
  // (montant > prix, cas limite) ne doit pas figurer dans les offres.
  const cartesPromos = versCartes(promos, actives).filter((c) => c.enPromo);
  const idsEnOffre = new Set(cartesPromos.map((p) => p.id));
  // Une même nouveauté ne doit pas se répéter dans les offres puis dans la
  // sélection : on pioche d'abord les produits inédits, puis on complète si
  // le catalogue est trop petit pour remplir les quatre cartes.
  const nouveautesBrutes = versCartes(nouveautes, actives);
  const cartesNouveautes = [
    ...nouveautesBrutes.filter((p) => !idsEnOffre.has(p.id)),
    ...nouveautesBrutes.filter((p) => idsEnOffre.has(p.id)),
  ].slice(0, 4);

  // Boutons catégories : « Jouets » est volontairement masqué de l'accueil.
  const cartesCategories = categories
    .filter((cat) => !/jouet/i.test(`${cat.slug} ${cat.nom}`))
    .map((cat) => ({ slug: cat.slug, nom: cat.nom }));

  // Réduction max affichée sur la bannière
  const maxReduc = cartesPromos.reduce(
    (m, p) =>
      p.enPromo && p.prix > 0
        ? Math.max(m, Math.round(((p.prix - p.prixAffiche) / p.prix) * 100))
        : m,
    0
  );
  const visuelPromo = cartesPromos.find((p) => p.image)?.image ?? null;

  // Compte à rebours du héros : la fin de promo la plus proche
  const finPromoProche =
    cartesPromos
      .map((c) => c.finPromo)
      .filter((f): f is string => Boolean(f))
      .sort()[0] ?? null;

  // Bannières administrables (CDC 7.1)
  const bannieres = bannieresDe(settings ?? { bannieres: [] });
  const avecHeroPromo = cartesPromos.length > 0;
  const nombreVitrine = bannieres.length + (avecHeroPromo ? 1 : 0);

  return (
    <main className="mx-auto max-w-7xl px-4 pb-10">
      {/* Salutation */}
      <div className="flex items-start justify-between gap-4 pt-5 motion-safe:animate-entree">
        <div className="min-w-0">
          <p className="text-sm font-medium text-gris-fonce">
            {prenom ? salutation : "Bienvenue"}
          </p>
          <h1 className="mt-0.5 font-sans text-[1.75rem] font-extrabold leading-tight tracking-tight text-noir sm:text-4xl">
            {prenom ?? (
              <>
                Chez <span className="text-bordeaux">SOUKEYNA</span>
              </>
            )}
          </h1>
        </div>
        <Link
          href={session?.user ? "/compte" : "/connexion"}
          aria-label={session?.user ? "Ouvrir mon compte" : "Se connecter"}
          className="press shrink-0 rounded-full bg-white px-4 py-2.5 text-xs font-extrabold text-vert shadow-[0_10px_28px_-20px_rgb(23_21_18/0.45)] ring-1 ring-black/5 hover:bg-vert-clair hover:text-vert-fonce"
        >
          {session?.user ? "Compte" : "Connexion"}
        </Link>
      </div>

      {/* Pilule de recherche : le placeholder tourne entre les catégories */}
      <PiluleRecherche
        exemples={[
          "Rechercher un article, une catégorie…",
          ...cartesCategories
            .slice(0, 5)
            .map((c) => `Rechercher « ${c.nom} »`),
        ]}
      />

      {/* Vitrine : promo mise en avant puis bannières administrables (CDC 7.1),
          dans le même carrousel à points comme sur une application mobile */}
      {nombreVitrine > 0 && (
        <CarrouselBannieres nombre={nombreVitrine}>
          {avecHeroPromo && (
            <div className="w-full min-w-0 shrink-0 snap-start">
              <HeroPromo
                reduction={maxReduc}
                visuel={visuelPromo ? (cloud(visuelPromo, 360) ?? visuelPromo) : null}
                finPromo={finPromoProche}
              />
            </div>
          )}
          {bannieres.map((b, i) => {
            const img = (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={cloud(b.url, 1200) ?? b.url}
                alt={b.titre ?? `Bannière ${i + 1}`}
                loading={i === 0 && !avecHeroPromo ? "eager" : "lazy"}
                fetchPriority={i === 0 && !avecHeroPromo ? "high" : "auto"}
                decoding="async"
                className="h-full w-full object-cover"
              />
            );
            return b.lien ? (
              <Link
                key={i}
                href={b.lien}
                className="zoom-scroll lift press relative h-40 w-full min-w-0 shrink-0 snap-start overflow-hidden rounded-[2rem] shadow-sm sm:h-52"
              >
                {img}
              </Link>
            ) : (
              <div
                key={i}
                className="zoom-scroll relative h-40 w-full min-w-0 shrink-0 snap-start overflow-hidden rounded-[2rem] shadow-sm sm:h-52"
              >
                {img}
              </div>
            );
          })}
        </CarrouselBannieres>
      )}

      {/* Entrées par public : repère immédiat sans connaître les noms (CDC 7.2),
          puis catégories en boutons texte — lecture instantanée, sans icônes */}
      <nav aria-label="Explorer par public ou catégorie" className="mt-6">
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:flex-wrap md:overflow-visible">
          {ENTREES_PUBLICS.map((entree, index) => (
            <Link
              key={entree.u}
              href={`/recherche?u=${entree.u}`}
              style={{ animationDelay: `${index * 35}ms` }}
              className="press shrink-0 rounded-full bg-vert px-4 py-2.5 text-xs font-extrabold text-white shadow-md shadow-vert/20 transition hover:bg-vert-fonce motion-safe:animate-entree"
            >
              {entree.label}
            </Link>
          ))}
        </div>
        {cartesCategories.length > 0 && (
          <div className="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-2 md:flex-wrap md:overflow-visible">
            {cartesCategories.map((cat, index) => (
              <Link
                key={cat.slug}
                href={`/categorie/${cat.slug}`}
                transitionTypes={["nav-forward"]}
                style={{ animationDelay: `${(index + ENTREES_PUBLICS.length) * 35}ms` }}
                className="press shrink-0 rounded-full bg-white px-4 py-2.5 text-xs font-extrabold text-noir shadow-sm ring-1 ring-black/5 transition hover:bg-vert-clair hover:text-vert hover:ring-vert/30 motion-safe:animate-entree"
              >
                {cat.nom}
              </Link>
            ))}
          </div>
        )}
      </nav>

      {/* Offres du moment */}
      {cartesPromos.length > 0 && (
        <section id="offres" className="mt-8 scroll-mt-20 motion-safe:animate-entree">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-sans text-xl font-extrabold tracking-tight text-noir">
                Offres du moment
              </h2>
              <p className="mt-0.5 text-xs text-gris-fonce">
                Les prix fondent, le style reste
              </p>
            </div>
            <Link
              href="/recherche?promo=1"
              className="press whitespace-nowrap rounded-full bg-white px-3.5 py-2 text-xs font-extrabold text-vert shadow-sm ring-1 ring-black/5 hover:bg-vert-clair"
            >
              Tout voir
            </Link>
          </div>
          <div className="no-scrollbar mt-4 flex snap-x snap-proximity gap-3 overflow-x-auto pb-3 pt-1">
            {cartesPromos.map((p, i) => (
              <DealCard key={p.slug} p={p} categorie={promos[i]?.categorie.nom} />
            ))}
          </div>
        </section>
      )}

      {/* Nouveautés */}
      {cartesNouveautes.length > 0 && (
        <section className="mt-9 motion-safe:animate-entree">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-sans text-xl font-extrabold tracking-tight text-noir">
                Sélection du moment
              </h2>
              <p className="mt-0.5 text-xs text-gris-fonce">
                Nouveautés à découvrir
              </p>
            </div>
            <Link
              href="/recherche"
              className="press whitespace-nowrap rounded-full bg-white px-3.5 py-2 text-xs font-extrabold text-vert shadow-sm ring-1 ring-black/5 hover:bg-vert-clair"
            >
              Tout voir
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {cartesNouveautes.map((p) => (
              <ProductCard
                key={p.slug}
                p={{ ...p, morph: !idsEnOffre.has(p.id) }}
              />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
