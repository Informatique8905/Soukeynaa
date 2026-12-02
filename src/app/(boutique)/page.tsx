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
  // Évite de montrer deux fois le même article dans les offres puis dans la
  // sélection ; si le catalogue est petit, on complète quand même les 4 cartes.
  const nouveautesBrutes = versCartes(nouveautes, actives);
  const cartesNouveautes = [
    ...nouveautesBrutes.filter((p) => !idsEnOffre.has(p.id)),
    ...nouveautesBrutes.filter((p) => idsEnOffre.has(p.id)),
  ].slice(0, 4);

  // Cartes catégories : photo dédiée en priorité, sinon image du dernier
  // produit ou d'un produit d'une sous-catégorie (catégories déjà
  // filtrées : photo ou produit publié quelque part dans la branche)
  const cartesCategories = categories
    .filter((cat) => !/jouet/i.test(`${cat.slug} ${cat.nom}`))
    .map((cat) => ({
      slug: cat.slug,
      nom: cat.nom,
      image:
        (cat.image as ImageJson | null)?.url ??
        (cat.produits[0]?.images as ImageJson[] | undefined)?.[0]?.url ??
        cat.enfants
          .flatMap((e) => e.produits)
          .map((p) => (p.images as ImageJson[] | undefined)?.[0]?.url)
          .find(Boolean) ??
        null,
    }));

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
      <div className="pt-5 motion-safe:animate-entree">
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
      </div>

      {/* Pilule de recherche : le placeholder tourne entre les catégories */}
      <PiluleRecherche
        exemples={[
          "Rechercher un article…",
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

      {/* Entrées par public en boutons texte, puis retour des catégories
          illustrées de l'ancienne interface — sans icônes décoratives */}
      <nav aria-label="Explorer par public ou catégorie" className="mt-6">
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:flex-wrap md:overflow-visible">
          {ENTREES_PUBLICS.map((entree, index) => (
            <Link
              key={entree.u}
              href={`/recherche?u=${entree.u}`}
              transitionTypes={["nav-forward"]}
              style={{ animationDelay: `${index * 35}ms` }}
              className="press inline-flex min-h-11 shrink-0 items-center rounded-full bg-vert px-4 py-2.5 text-[13px] font-extrabold text-white shadow-md shadow-vert/20 transition hover:bg-vert-fonce motion-safe:animate-entree"
            >
              {entree.label}
            </Link>
          ))}
        </div>
        {cartesCategories.length > 0 && (
          <div className="no-scrollbar -mx-4 mt-4 flex snap-x gap-3 overflow-x-auto px-4 pb-2 md:flex-wrap md:overflow-visible">
            {cartesCategories.map((cat, index) => (
              <Link
                key={cat.slug}
                href={`/categorie/${cat.slug}`}
                transitionTypes={["nav-forward"]}
                style={{ animationDelay: `${(index + ENTREES_PUBLICS.length) * 35}ms` }}
                className="press group flex w-[4.8rem] shrink-0 snap-start flex-col items-center gap-2 motion-safe:animate-entree"
              >
                <span className="grid size-[4.35rem] place-items-center overflow-hidden rounded-[1.45rem] bg-white p-1.5 shadow-[0_12px_28px_-22px_rgb(23_21_18/0.5)] ring-1 ring-black/5 transition group-hover:-translate-y-0.5 group-hover:ring-vert/30">
                  {cat.image ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={cloud(cat.image, 240) ?? cat.image}
                      alt={cat.nom}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full rounded-[1rem] object-cover transition duration-500 group-hover:scale-110"
                    />
                  ) : (
                    <span className="grid size-11 place-items-center rounded-[1rem] bg-vert-clair text-lg font-extrabold text-vert">
                      {cat.nom.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                </span>
                <span className="line-clamp-2 min-h-8 max-w-full text-center text-[11px] font-bold leading-tight text-noir">
                  {cat.nom}
                </span>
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
              transitionTypes={["nav-forward"]}
              className="press inline-flex min-h-10 items-center whitespace-nowrap rounded-full bg-white px-3.5 py-2 text-xs font-extrabold text-vert shadow-sm ring-1 ring-black/5 hover:bg-vert-clair"
            >
              Tout voir
            </Link>
          </div>
          <div className="no-scrollbar mt-4 flex snap-x snap-proximity gap-3 overflow-x-auto pb-3 pt-1">
            {cartesPromos.map((p) => (
              <DealCard key={p.slug} p={p} categorie={p.categorie ?? undefined} />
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
              transitionTypes={["nav-forward"]}
              className="press inline-flex min-h-10 items-center whitespace-nowrap rounded-full bg-white px-3.5 py-2 text-xs font-extrabold text-vert shadow-sm ring-1 ring-black/5 hover:bg-vert-clair"
            >
              Tout voir
            </Link>
          </div>
          <div className="mt-4 cascade grid grid-cols-2 gap-3 lg:grid-cols-4">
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
