import Link from "next/link";
import { Fragment } from "react";
import { getPrisma } from "@/lib/db";
import { dateHeureFr, dureeTexte } from "@/lib/format";
import { arreterTerminees, basculerPromotion, supprimerPromotion } from "./actions";
import { BoutonSupprimer } from "@/components/admin/BoutonSupprimer";
import { FormPromotion } from "./FormPromotion";
import {
  CarteListe,
  EnTetePage,
  Panneau,
  Pastille,
  Vide,
  bouton,
} from "@/components/admin/ui";

const FILTRES = [
  "",
  "en_cours",
  "programmee",
  "terminee",
  "arretee",
] as const;

const ETAT_LABELS: Record<string, string> = {
  en_cours: "En cours",
  programmee: "Programmées",
  terminee: "Terminées",
  arretee: "Arrêtées",
};

export default async function PagePromotions({
  searchParams,
}: {
  searchParams: Promise<{ etat?: string; edit?: string; copie?: string }>;
}) {
  const { etat, edit, copie } = await searchParams;
  const prisma = getPrisma();
  const [promotions, produits, categories] = await Promise.all([
    prisma.promotion.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.product.findMany({
      where: { statut: { not: "desactive" } },
      select: { id: true, nom: true, categorieId: true },
      orderBy: { nom: "asc" },
    }),
    prisma.category.findMany({
      select: { id: true, nom: true, univers: true },
      orderBy: { nom: "asc" },
    }),
  ]);
  const now = new Date();

  // ?edit=N pré-remplit le formulaire (CDC 6.5 : modification des promos) ;
  // ?copie=N pré-remplit aussi mais crée une nouvelle promo (dates à choisir).
  const cibleDe = (p: (typeof promotions)[number]) => ({
    nom: p.nom,
    type: p.type,
    valeur: p.valeur,
    portee: p.portee,
    cibleIds: p.portee === "produits" ? p.produitIds : p.categorieIds,
    debut: p.debut.toISOString(),
    fin: p.fin.toISOString(),
  });
  const trouve = (v?: string) =>
    Number.isInteger(Number(v)) && Number(v) > 0
      ? promotions.find((p) => p.id === Number(v))
      : undefined;
  const aEditer = trouve(edit);
  const aCopier = aEditer ? undefined : trouve(copie);
  const initiales = aEditer
    ? cibleDe(aEditer)
    : aCopier
      ? { ...cibleDe(aCopier), debut: "", fin: "" }
      : null;

  type Promo = (typeof promotions)[number];

  // État calculé d'une promotion — un seul point de vérité pour
  // la pastille affichée, le filtre et le tri « à traiter ».
  const etatDe = (p: Promo) => {
    if (!p.active) return "arretee";
    if (p.debut > now) return "programmee";
    if (p.fin < now) return "terminee";
    return "en_cours";
  };

  // Terminée mais encore marquée active = à arrêter (sinon elle
  // reste comptée « active » côté métier). Remontée en tête,
  // surlignée en vert comme les commandes à traiter.
  const aArreter = (p: Promo) => etatDe(p) === "terminee";
  const nbAArreter = promotions.filter(aArreter).length;

  const liste = etat
    ? promotions.filter((p) => etatDe(p) === etat)
    : promotions;
  liste.sort((a, b) => Number(aArreter(b)) - Number(aArreter(a)));
  const iPremiereAJour = liste.findIndex((p) => !aArreter(p));
  const aDeuxGroupes = iPremiereAJour > 0 && liste.length > iPremiereAJour;

  const etatPill = (p: Promo) => {
    const e = etatDe(p);
    if (e === "arretee") return <Pastille ton="rouge">Arrêtée</Pastille>;
    if (e === "programmee") return <Pastille ton="bleu">Programmée</Pastille>;
    if (e === "terminee") return <Pastille ton="gris">Terminée</Pastille>;
    return <Pastille ton="vert">En cours</Pastille>;
  };

  const reduction = (p: Promo) =>
    p.type === "pourcentage" ? `-${p.valeur} %` : `-${p.valeur} FCFA`;

  const portee = (p: Promo) => {
    const n = (p.portee === "produits" ? p.produitIds : p.categorieIds).length;
    // Nombre de produits réellement touchés (les catégories les contiennent)
    const nbProduits =
      p.portee === "produits"
        ? n
        : produits.filter((x) => p.categorieIds.includes(x.categorieId)).length;
    return `${n} ${p.portee === "produits" ? "produit" : "catégorie"}${n > 1 ? "s" : ""} · ≈ ${nbProduits} article${nbProduits > 1 ? "s" : ""}`;
  };

  // Temps restant — dynamique : « Fin dans 3 j » / « Démarre dans 5 h »
  const reste = (p: Promo) => {
    const e = etatDe(p);
    if (e === "en_cours") {
      const ms = p.fin.getTime() - now.getTime();
      return {
        t: `Fin dans ${dureeTexte(ms)}`,
        urgent: ms < 24 * 3_600_000,
      };
    }
    if (e === "programmee") {
      return {
        t: `Démarre dans ${dureeTexte(p.debut.getTime() - now.getTime())}`,
        urgent: false,
      };
    }
    return null;
  };

  const actions = (p: Promo) => (
    <div className="flex items-center justify-end gap-1.5">
      <Link
        href={`/admin/promotions?edit=${p.id}`}
        className={bouton("fantome", "sm")}
      >
        Modifier
      </Link>
      <Link
        href={`/admin/promotions?copie=${p.id}`}
        className={bouton("fantome", "sm")}
        title="Pré-remplit le formulaire pour recréer cette promo"
      >
        Dupliquer
      </Link>
      <form action={basculerPromotion.bind(null, p.id)}>
        <button className={bouton(p.active ? "secondaire" : "primaire", "sm")}>
          {p.active ? "Arrêter" : "Réactiver"}
        </button>
      </form>
      <BoutonSupprimer nom={p.nom} action={supprimerPromotion.bind(null, p.id)} />
    </div>
  );

  const vide = (
    <Vide titre="Aucune promotion">
      Les soldes et ventes flash créées apparaîtront ici.
    </Vide>
  );

  return (
    <div className="flex flex-col gap-6">
      <EnTetePage
        titre="Promotions"
        description="Soldes, réductions ponctuelles et ventes flash, sans codes promo (CDC 6.4)."
      />

      <div className="flex flex-wrap items-center gap-1.5">
        {nbAArreter > 0 && (
          <form action={arreterTerminees}>
            <button
              className={bouton("secondaire", "sm", "h-9 border-vert/40 text-vert")}
              title="Arrête en une fois toutes les promotions arrivées à leur fin"
            >
              Tout arrêter ({nbAArreter})
            </button>
          </form>
        )}
        {FILTRES.map((e) => {
          const actif = etat === e || (!etat && !e);
          return (
            <Link
              key={e}
              href={e ? `/admin/promotions?etat=${e}` : "/admin/promotions"}
              aria-current={actif ? "page" : undefined}
              className={`inline-flex h-9 items-center rounded-lg border px-3.5 text-xs font-medium transition-colors ${
                actif
                  ? "border-vert bg-vert text-white shadow-sm"
                  : "border-border bg-white text-muted-foreground hover:border-vert/40 hover:text-foreground"
              }`}
            >
              {e ? ETAT_LABELS[e] : "Toutes"}
            </Link>
          );
        })}
      </div>

      <Panneau
        titre={
          aEditer
            ? `Modifier « ${aEditer.nom} »`
            : aCopier
              ? `Dupliquer « ${aCopier.nom} »`
              : "Nouvelle promotion"
        }
        description={
          aEditer
            ? "Les dates, la valeur et les cibles sont ajustables — l'état actif/arrêté est préservé."
            : aCopier
              ? "Même valeur et mêmes cibles — choisissez la nouvelle période."
              : "Les champs marqués * sont obligatoires — la promo démarre et s'arrête seule aux dates choisies."
        }
      >
        {/* key : l'état interne (cibles, dates) se réinitialise quand on
            passe d'une promo à l'autre ou retour à la création */}
        <FormPromotion
          key={aEditer ? `e${aEditer.id}` : aCopier ? `c${aCopier.id}` : "nouvelle"}
          produits={produits}
          categories={categories}
          id={aEditer?.id}
          initiales={initiales}
        />
      </Panneau>

      {/* Mobile : cartes */}
      <div className="space-y-3 md:hidden">
        {liste.map((p, i) => (
          <div key={p.id}>
            {aDeuxGroupes && i === iPremiereAJour && (
              <p className="pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                À jour
              </p>
            )}
            <CarteListe
              className={aArreter(p) ? "border-vert/30 bg-vert-clair/50" : ""}
            >
              <div className="flex items-start justify-between gap-3">
                <p className="min-w-0 truncate font-semibold">{p.nom}</p>
                {etatPill(p)}
              </div>
              <p className="mt-1 text-sm">
                <span className="font-semibold text-vert tabular-nums">{reduction(p)}</span>
                <span className="text-muted-foreground"> · {portee(p)}</span>
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                Du {dateHeureFr(p.debut)} au {dateHeureFr(p.fin)}
              </p>
              {reste(p) && (
                <p
                  className={`mt-0.5 text-xs font-semibold ${
                    reste(p)!.urgent ? "text-destructive" : "text-vert"
                  }`}
                >
                  {reste(p)!.t}
                </p>
              )}
              <div className="mt-3 flex justify-end border-t border-border pt-3">{actions(p)}</div>
            </CarteListe>
          </div>
        ))}
        {liste.length === 0 && <CarteListe className="p-0">{vide}</CarteListe>}
      </div>

      {/* Desktop : tableau */}
      <Panneau corps="p-0" className="hidden md:block">
        {liste.length === 0 ? (
          vide
        ) : (
          <div className="overflow-x-auto">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Nom</th>
                  <th className="num">Réduction</th>
                  <th>Portée</th>
                  <th>Période</th>
                  <th>État</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {liste.map((p, i) => (
                  <Fragment key={p.id}>
                    {aDeuxGroupes && i === iPremiereAJour && (
                      <tr aria-hidden className="sep-groupe">
                        <td colSpan={10}>À jour</td>
                      </tr>
                    )}
                    <tr className={aArreter(p) ? "non-traitee" : undefined}>
                      <td className="font-medium">{p.nom}</td>
                      <td className="num font-semibold text-vert">{reduction(p)}</td>
                      <td className="text-muted-foreground">{portee(p)}</td>
                      <td className="text-xs text-muted-foreground tabular-nums">
                        {dateHeureFr(p.debut)}
                        <span className="block">au {dateHeureFr(p.fin)}</span>
                        {reste(p) && (
                          <span
                            className={`block font-semibold ${
                              reste(p)!.urgent
                                ? "text-destructive"
                                : "text-vert"
                            }`}
                          >
                            {reste(p)!.t}
                          </span>
                        )}
                      </td>
                      <td>{etatPill(p)}</td>
                      <td>{actions(p)}</td>
                    </tr>
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panneau>
    </div>
  );
}
