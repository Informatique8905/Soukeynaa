import Link from "next/link";
import { ArrowDown, ArrowUp } from "lucide-react";
import { getPrisma } from "@/lib/db";
import {
  creerCategorie,
  basculerCategorie,
  creerSuggestions,
  changerPublicCategorie,
  deplacerCategorie,
  modifierCategorie,
  supprimerCategorie,
} from "./actions";
import { SelectPublic } from "./SelectPublic";
import { PhotoCategorie, type PhotoCat } from "./PhotoCategorie";
import {
  BoutonSupprimerCategorie,
  ModifierCategorie,
} from "./ActionsCategorie";
import {
  ORDRE_PUBLICS,
  SUGGESTIONS_CATEGORIES,
  UNIVERS_LABELS,
} from "@/lib/constants";
import {
  CarteListe,
  CaseLibellee,
  Champ,
  EnTetePage,
  Panneau,
  Pastille,
  Vide,
  bouton,
  champ,
} from "@/components/admin/ui";

export default async function PageCategories() {
  const prisma = getPrisma();
  const categories = await prisma.category.findMany({
    orderBy: [{ parentId: "asc" }, { ordre: "asc" }, { nom: "asc" }],
    include: { parent: { select: { nom: true } }, _count: { select: { produits: true, enfants: true } } },
  });
  const racines = categories.filter((c) => !c.parentId);
  // Liste groupée par public : chaque cible voit ses catégories ensemble,
  // racine suivie de ses sous-catégories.
  const groupesCategories = ORDRE_PUBLICS.map((u) => {
    const du = categories.filter((c) => c.univers === u);
    const liste = du
      .filter((c) => !c.parentId)
      .flatMap((r) => [r, ...du.filter((e) => e.parentId === r.id)]);
    return { univers: u, liste };
  }).filter((g) => g.liste.length > 0);

  const existants = new Set(categories.map((c) => c.nom.trim().toLowerCase()));
  // Suggestions groupées par public : chaque lot ne montre que ce qui
  // manque — la boutique devient « prête à l'emploi » en un clic.
  const groupes = SUGGESTIONS_CATEGORIES.map((g) => ({
    ...g,
    manquantes: g.noms.filter((n) => !existants.has(n.toLowerCase())),
  })).filter((g) => g.manquantes.length > 0);
  const nbSuggestions = groupes.reduce((s, g) => s + g.manquantes.length, 0);

  const etat = (active: boolean) =>
    active ? <Pastille ton="vert">Active</Pastille> : <Pastille ton="gris">Inactive</Pastille>;

  const bascule = (c: (typeof categories)[number]) => (
    <form action={basculerCategorie.bind(null, c.id)}>
      <button className={bouton(c.active ? "secondaire" : "primaire", "sm")}>
        {c.active ? "Désactiver" : "Activer"}
      </button>
    </form>
  );

  /** ↑ ↓ entre catégories du même parent (même public dans un groupe). */
  const fleches = (
    c: (typeof categories)[number],
    freres: (typeof categories)[number][]
  ) => {
    const i = freres.findIndex((f) => f.id === c.id);
    const cls = `${bouton("secondaire", "sm")} px-1.5 disabled:opacity-40`;
    return (
      <span className="inline-flex gap-0.5">
        <form action={deplacerCategorie.bind(null, c.id, "haut")}>
          <button disabled={i <= 0} title="Monter" className={cls}>
            <ArrowUp size={12} />
          </button>
        </form>
        <form action={deplacerCategorie.bind(null, c.id, "bas")}>
          <button
            disabled={i < 0 || i >= freres.length - 1}
            title="Descendre"
            className={cls}
          >
            <ArrowDown size={12} />
          </button>
        </form>
      </span>
    );
  };

  /** Toutes les actions d'une catégorie : voir, modifier, réordonner,
   *  supprimer (seulement si vide), activer/désactiver. */
  const actionsCategorie = (
    c: (typeof categories)[number],
    freres: (typeof categories)[number][]
  ) => (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      <Link
        href={`/categorie/${c.slug}`}
        target="_blank"
        className={bouton("secondaire", "sm")}
      >
        Voir
      </Link>
      <ModifierCategorie
        categorie={{
          id: c.id,
          nom: c.nom,
          ordre: c.ordre,
          active: c.active,
          univers: c.univers,
          parentId: c.parentId,
          nbEnfants: c._count.enfants,
        }}
        racines={racines
          .filter((r) => r.univers === c.univers)
          .map((r) => ({ id: r.id, nom: r.nom }))}
        action={modifierCategorie.bind(null, c.id)}
      />
      {fleches(c, freres)}
      {c._count.produits === 0 && c._count.enfants === 0 ? (
        <BoutonSupprimerCategorie
          nom={c.nom}
          action={supprimerCategorie.bind(null, c.id)}
        />
      ) : (
        <button
          disabled
          title="Contient des produits ou des sous-catégories"
          className={`${bouton("secondaire", "sm")} opacity-40`}
        >
          Supprimer
        </button>
      )}
      {bascule(c)}
    </div>
  );

  const vide = (
    <Vide titre="Aucune catégorie">Créez la première à l&apos;aide du formulaire ci-dessus.</Vide>
  );

  const carte = (
    c: (typeof categories)[number],
    freres: (typeof categories)[number][]
  ) => (
    <CarteListe key={c.id} className={c.parentId ? "ml-4" : undefined}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold">{c.nom}</p>
          <p className="truncate text-xs text-muted-foreground">/{c.slug}</p>
          <div className="mt-1">
            <SelectPublic
              univers={c.univers}
              estEnfant={c.parentId != null}
              action={changerPublicCategorie.bind(null, c.id)}
            />
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {c.parent ? `Dans ${c.parent.nom} · ` : ""}
            <Link
              href={`/admin/produits?categorie=${c.id}`}
              className="hover:underline"
            >
              {c._count.produits} produit(s)
            </Link>
          </p>
          <div className="mt-2">
            <PhotoCategorie
              id={c.id}
              image={c.image as unknown as PhotoCat | null}
            />
          </div>
        </div>
        {etat(c.active)}
      </div>
      <div className="mt-3 border-t border-border pt-3">
        {actionsCategorie(c, freres)}
      </div>
    </CarteListe>
  );

  const ligne = (
    c: (typeof categories)[number],
    freres: (typeof categories)[number][]
  ) => (
    <tr key={c.id}>
      <td className="font-medium">
        <span className={c.parentId ? "flex items-center gap-2 pl-5" : undefined}>
          {c.parentId && <span aria-hidden className="h-px w-3 bg-border" />}
          <span>
            {c.nom}
            <span className="block text-xs font-normal text-muted-foreground">
              /{c.slug}
            </span>
          </span>
        </span>
      </td>
      <td>
        <PhotoCategorie
          id={c.id}
          image={c.image as unknown as PhotoCat | null}
        />
      </td>
      <td>
        <SelectPublic
          univers={c.univers}
          estEnfant={c.parentId != null}
          action={changerPublicCategorie.bind(null, c.id)}
        />
      </td>
      <td className="text-muted-foreground">{c.parent?.nom ?? "—"}</td>
      <td className="num">
        <Link
          href={`/admin/produits?categorie=${c.id}`}
          className="hover:underline"
        >
          {c._count.produits}
        </Link>
      </td>
      <td>{etat(c.active)}</td>
      <td>{actionsCategorie(c, freres)}</td>
    </tr>
  );

  return (
    <div className="flex flex-col gap-6">
      <EnTetePage
        titre="Catégories"
        description="Organisez le catalogue par catégories et sous-catégories. Une catégorie racine active s'affiche sur l'accueil dès qu'elle a une photo ou des produits publiés."
      />

      <Panneau titre="Nouvelle catégorie">
        <form
          action={creerCategorie}
          className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2 lg:grid-cols-[1.2fr_8rem_1.2fr_5rem_auto_auto]"
        >
          <Champ label="Nom">
            <input name="nom" required className={champ} />
          </Champ>
          <Champ
            label="Public"
            aide="Une sous-catégorie reprend le public de son parent"
          >
            <select name="univers" className={champ}>
              {ORDRE_PUBLICS.map((u) => (
                <option key={u} value={u}>
                  {UNIVERS_LABELS[u]}
                </option>
              ))}
            </select>
          </Champ>
          <Champ label="Parent">
            <select name="parent" className={champ}>
              <option value="">Aucun (catégorie racine)</option>
              {ORDRE_PUBLICS.map((u) => {
                const du = racines.filter((c) => c.univers === u);
                return du.length === 0 ? null : (
                  <optgroup key={u} label={UNIVERS_LABELS[u]}>
                    {du.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nom}
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
          </Champ>
          <Champ label="Ordre">
            <input name="ordre" type="number" defaultValue={0} className={champ} />
          </Champ>
          <CaseLibellee name="active" defaultChecked className="h-10">
            Active
          </CaseLibellee>
          <button className={bouton("primaire")}>Ajouter</button>
        </form>
        {groupes.length > 0 && (
          <div className="mt-4 border-t border-border pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Catégories prêtes à l&apos;emploi, un clic pour ajouter
              </p>
              <form action={creerSuggestions}>
                <button className={bouton("secondaire", "sm")}>
                  Tout ajouter ({nbSuggestions})
                </button>
              </form>
            </div>
            <div className="mt-3 space-y-3">
              {groupes.map((g) => (
                <div key={g.univers}>
                  <p className="mb-1.5 text-xs font-bold text-vert-fonce">
                    {UNIVERS_LABELS[g.univers]}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {g.manquantes.map((s) => (
                      <form key={s} action={creerCategorie}>
                        <input type="hidden" name="nom" value={s} />
                        <input type="hidden" name="univers" value={g.univers} />
                        <input type="hidden" name="active" value="on" />
                        <button className="rounded-full border border-border px-3 py-1.5 text-xs font-semibold text-muted-foreground transition hover:border-vert hover:bg-vert-clair hover:text-vert-fonce">
                          + {s}
                        </button>
                      </form>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Panneau>

      {/* Mobile : cartes groupées par public */}
      <div className="space-y-5 md:hidden">
        {groupesCategories.map((g) => (
          <section key={g.univers}>
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-vert-fonce">
              {UNIVERS_LABELS[g.univers]} · {g.liste.length}
            </p>
            <div className="space-y-3">
              {g.liste.map((c) =>
                carte(
                  c,
                  g.liste.filter((x) => x.parentId === c.parentId)
                )
              )}
            </div>
          </section>
        ))}
        {categories.length === 0 && <CarteListe className="p-0">{vide}</CarteListe>}
      </div>

      {/* Desktop : tableau */}
      <Panneau corps="p-0" className="hidden md:block">
        {categories.length === 0 ? (
          vide
        ) : (
          <div className="overflow-x-auto">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Nom</th>
                  <th>Photo</th>
                  <th>Public</th>
                  <th>Parent</th>
                  <th className="num">Produits</th>
                  <th>État</th>
                  <th className="text-right">Action</th>
                </tr>
              </thead>
              {groupesCategories.map((g) => (
                <tbody key={g.univers}>
                  <tr>
                    <td
                      colSpan={7}
                      className="bg-muted/60 py-2 text-xs font-bold uppercase tracking-wider text-vert-fonce"
                    >
                      {UNIVERS_LABELS[g.univers]} · {g.liste.length} catégorie
                      {g.liste.length > 1 ? "s" : ""}
                    </td>
                  </tr>
                  {g.liste.map((c) =>
                    ligne(
                      c,
                      g.liste.filter((x) => x.parentId === c.parentId)
                    )
                  )}
                </tbody>
              ))}
            </table>
          </div>
        )}
      </Panneau>
    </div>
  );
}
