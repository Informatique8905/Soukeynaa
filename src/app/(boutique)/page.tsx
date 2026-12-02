import Link from "next/link";
import {
  Baby,
  Gem,
  Shirt,
  Sparkles,
  UserRound,
} from "lucide-react";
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
  {
    u: "femmes",
    label: "Femmes",
    icone: Sparkles,
    classe: "bg-dore-clair text-bordeaux",
  },
  {
    u: "hommes",
    label: "Hommes",
    icone: Shirt,
    classe: "bg-vert-clair text-vert",
  },
  {
    u: "enfants",
    label: "Enfants",
    icone: Baby,
    classe: "bg-gris text-noir",
  },
  {
    u: "accessoires",
    label: "Accessoires",
    icone: Gem,
    classe: "bg-bordeaux/10 text-bordeaux",
  },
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

  // Un produit ciblé par une promo dont le prix ne baisse pas réellement
  // (montant > prix, cas limite) ne doit pas figurer dans les offres.
  const cartesPromos = versCartes(promos, actives).filter((c) => c.enPromo);
  const cartesNouveautes = versCartes(nouveautes, actives);
  const idsEnOffre = new Set(cartesPromos.map((p) => p.id));

  // Cartes catégories : photo dédiée en priorité, sinon image du dernier
  // produit ou d'un produit d'une sous-catégorie (catégories déjà
  // filtrées : photo ou produit publié quelque part dans la branche)
  const cartesCategories = categories.map((cat) => ({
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
      <div className="flex items-start justify-between gap-4 pt-5">
        <div className="min-w-0">
          <p className="text-sm font-medium text-gris-fonce">
            {prenom ? "Bonjour," : "Bienvenue"}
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
          className="press grid size-11 shrink-0 place-items-center rounded-full bg-white text-sm font-extrabold text-vert shadow-[0_10px_28px_-20px_rgb(23_21_18/0.45)] ring-1 ring-black/5 hover:text-vert-fonce"
        >
          {prenom ? prenom.slice(0, 1).toUpperCase() : <UserRound className="size-4" aria-hidden />}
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
          puis catégories illustrées dans le même rail façon raccourcis d'app */}
      <nav
        aria-label="Explorer par public ou catégorie"
        className="no-scrollbar -mx-4 mt-6 flex snap-x gap-4 overflow-x-auto px-4 pb-2 md:flex-wrap md:overflow-visible"
      >
        {ENTREES_PUBLICS.map((entree) => {
          const Icone = entree.icone;
          return (
            <Link
              key={entree.u}
              href={`/recherche?u=${entree.u}`}
              className="press group flex w-[4.8rem] shrink-0 snap-start flex-col items-center gap-2"
            >
              <span className="grid size-[4.35rem] place-items-center rounded-[1.45rem] bg-white shadow-[0_12px_28px_-22px_rgb(23_21_18/0.5)] ring-1 ring-black/5 transition group-hover:-translate-y-0.5 group-hover:ring-vert/30">
                <span className={`grid size-11 place-items-center rounded-[1rem] ${entree.classe}`}>
                  <Icone className="size-5" aria-hidden />
                </span>
              </span>
              <span className="max-w-full truncate text-xs font-bold text-noir">
                {entree.label}
              </span>
            </Link>
          );
        })}
        {cartesCategories.map((cat) => (
          <Link
            key={cat.slug}
            href={`/categorie/${cat.slug}`}
            transitionTypes={["nav-forward"]}
            className="press group flex w-[4.8rem] shrink-0 snap-start flex-col items-center gap-2"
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
            <span className="max-w-full truncate text-xs font-bold text-noir">
              {cat.nom}
            </span>
          </Link>
        ))}
      </nav>

      {/* Offres du moment */}
      {cartesPromos.length > 0 && (
        <section id="offres" className="mt-8 scroll-mt-20">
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
          <div className="no-scrollbar mt-4 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-3 pt-1">
            {cartesPromos.map((p, i) => (
              <DealCard key={p.slug} p={p} categorie={promos[i]?.categorie.nom} />
            ))}
          </div>
        </section>
      )}

      {/* Nouveautés */}
      {cartesNouveautes.length > 0 && (
        <section className="mt-9">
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
