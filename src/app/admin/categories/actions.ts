"use server";

import { revalidatePath, updateTag } from "next/cache";
import { getPrisma } from "@/lib/db";
import { requireStaff } from "@/lib/admin";
import { logAudit } from "@/lib/audit";
import { slugify } from "@/lib/format";
import { categorieSchema, imageProduitSchema } from "@/lib/validation";
import { SUGGESTIONS_CATEGORIES } from "@/lib/constants";
import { signalerChangement } from "@/lib/events";
import { Prisma } from "@/generated/prisma/client";

/** Photo de catégorie depuis un champ caché JSON : absent → inchangée,
 *  ""/"null" → retirée, sinon validée (upload signé Cloudinary). */
function lireImage(formData: FormData) {
  const brut = formData.get("image");
  if (brut == null) return undefined;
  const s = String(brut).trim();
  if (!s || s === "null") return Prisma.DbNull;
  return imageProduitSchema.parse(JSON.parse(s)) as Prisma.InputJsonValue;
}

function revaliderCategories() {
  revalidatePath("/admin/categories");
  revalidatePath("/admin/produits/nouveau");
  revalidatePath("/admin/produits/[id]", "page");
  revalidatePath("/", "layout");
  updateTag("catalogue");
  signalerChangement({ catalogue: true });
}

async function slugUnique(base: string, exclureId?: number) {
  const prisma = getPrisma();
  let slug = base;
  let i = 1;
  while (
    await prisma.category.findFirst({
      where: { slug, ...(exclureId ? { NOT: { id: exclureId } } : {}) },
    })
  ) {
    slug = `${base}-${++i}`;
  }
  return slug;
}

export async function creerCategorie(formData: FormData) {
  await requireStaff();
  const prisma = getPrisma();
  const parsed = categorieSchema.safeParse({
    nom: formData.get("nom"),
    univers: formData.get("univers"),
    parent: formData.get("parent") || null,
    ordre: Number(formData.get("ordre") ?? 0),
    active: formData.get("active") === "on",
  });
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message);
  const { nom, parent, ordre, active } = parsed.data;
  let { univers } = parsed.data;

  // Max 2 niveaux (CDC 4.6) — et le public d'une sous-catégorie suit
  // toujours celui de sa racine (cohérence recherche/filtres).
  if (parent) {
    const p = await prisma.category.findUnique({ where: { id: parent } });
    if (!p || p.parentId) {
      throw new Error("Sous-catégorie invalide (trop de niveaux)");
    }
    univers = p.univers;
  }

  const image = lireImage(formData);
  const cat = await prisma.category.create({
    data: {
      nom,
      slug: await slugUnique(slugify(nom)),
      univers,
      parentId: parent,
      ordre,
      active,
      ...(image !== undefined ? { image } : {}),
    },
  });
  await logAudit({
    action: "categorie.creee",
    entiteType: "Category",
    entiteId: cat.id,
    apres: { nom, parent },
  });
  revaliderCategories();
}

/** Crée d'un coup les catégories types manquantes, réparties par public
 *  (CDC 4.1) — catalogue prêt à l'emploi dès le premier produit. */
export async function creerSuggestions() {
  await requireStaff();
  const prisma = getPrisma();
  const existants = new Set(
    (await prisma.category.findMany({ select: { nom: true } })).map((c) =>
      c.nom.trim().toLowerCase()
    )
  );
  const aCreer = SUGGESTIONS_CATEGORIES.flatMap((g) =>
    g.noms
      .filter((n) => !existants.has(n.toLowerCase()))
      .map((nom) => ({ nom, univers: g.univers }))
  );
  for (const s of aCreer) {
    await prisma.category.create({
      data: {
        nom: s.nom,
        slug: await slugUnique(slugify(s.nom)),
        univers: s.univers,
        active: true,
      },
    });
  }
  if (aCreer.length) {
    await logAudit({
      action: "categorie.suggestions",
      entiteType: "Category",
      entiteId: 0,
      apres: { nombre: aCreer.length },
    });
  }
  revaliderCategories();
}

export async function modifierCategorie(id: number, formData: FormData) {
  await requireStaff();
  const prisma = getPrisma();
  const avant = await prisma.category.findUniqueOrThrow({
    where: { id },
    include: { _count: { select: { enfants: true } } },
  });
  const parsed = categorieSchema.safeParse({
    nom: formData.get("nom"),
    univers: formData.get("univers"),
    parent: formData.get("parent") || null,
    ordre: Number(formData.get("ordre") ?? 0),
    active: formData.get("active") === "on",
  });
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message);
  const { nom, parent, ordre, active } = parsed.data;
  let { univers } = parsed.data;

  if (parent) {
    if (parent === id) throw new Error("Une catégorie ne peut pas être son propre parent");
    // Une racine avec des sous-catégories ne peut pas devenir enfant —
    // ses enfants deviendraient des petits-enfants (max 2 niveaux).
    if (avant._count.enfants > 0)
      throw new Error("Cette catégorie a des sous-catégories : elle doit rester racine");
    const p = await prisma.category.findUnique({ where: { id: parent } });
    if (!p || p.parentId) {
      throw new Error("Sous-catégorie invalide");
    }
    univers = p.univers;
  }

  const image = lireImage(formData);
  await prisma.category.update({
    where: { id },
    data: {
      nom,
      slug: await slugUnique(slugify(nom), id),
      univers,
      parentId: parent,
      ordre,
      active,
      ...(image !== undefined ? { image } : {}),
    },
  });
  await logAudit({
    action: "categorie.modifiee",
    entiteType: "Category",
    entiteId: id,
    avant: { nom: avant.nom, active: avant.active },
    apres: { nom, active },
  });
  revaliderCategories();
}

/** Change le public d'une catégorie racine — ses sous-catégories
 *  suivent dans la même transaction (règle d'héritage du public). */
export async function changerPublicCategorie(id: number, univers: string) {
  await requireStaff();
  const prisma = getPrisma();
  if (!["enfants", "hommes", "femmes", "accessoires"].includes(univers))
    throw new Error("Public invalide");
  const cat = await prisma.category.findUniqueOrThrow({ where: { id } });
  if (cat.parentId != null)
    throw new Error("Le public d'une sous-catégorie suit celui de son parent");

  await prisma.$transaction([
    prisma.category.update({
      where: { id },
      data: { univers: univers as typeof cat.univers },
    }),
    prisma.category.updateMany({
      where: { parentId: id },
      data: { univers: univers as typeof cat.univers },
    }),
  ]);
  await logAudit({
    action: "categorie.public",
    entiteType: "Category",
    entiteId: id,
    avant: { univers: cat.univers },
    apres: { univers },
  });
  revaliderCategories();
}

/** Monte/descend la catégorie dans son groupe (même parent, même public) —
 *  l'ordre pilote l'affichage boutique (accueil, navigation). */
export async function deplacerCategorie(id: number, sens: "haut" | "bas") {
  await requireStaff();
  const prisma = getPrisma();
  const cat = await prisma.category.findUniqueOrThrow({ where: { id } });
  const freres = await prisma.category.findMany({
    where: { parentId: cat.parentId, univers: cat.univers },
    orderBy: [{ ordre: "asc" }, { nom: "asc" }],
    select: { id: true },
  });
  const i = freres.findIndex((c) => c.id === id);
  const j = sens === "haut" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= freres.length) return;
  [freres[i], freres[j]] = [freres[j], freres[i]];
  await prisma.$transaction(
    freres.map((c, idx) =>
      prisma.category.update({ where: { id: c.id }, data: { ordre: idx } })
    )
  );
  revaliderCategories();
}

/** Suppression autorisée uniquement si la catégorie est vide — les
 *  produits et sous-catégories rattachés doivent être déplacés avant. */
export async function supprimerCategorie(id: number) {
  await requireStaff();
  const prisma = getPrisma();
  const cat = await prisma.category.findUniqueOrThrow({
    where: { id },
    include: { _count: { select: { produits: true, enfants: true } } },
  });
  if (cat._count.produits > 0)
    throw new Error("Impossible : la catégorie contient des produits");
  if (cat._count.enfants > 0)
    throw new Error("Impossible : la catégorie a des sous-catégories");
  await prisma.category.delete({ where: { id } });
  await logAudit({
    action: "categorie.supprimee",
    entiteType: "Category",
    entiteId: id,
    avant: { nom: cat.nom },
  });
  revaliderCategories();
}

/** Photo illustrant la catégorie sur l'accueil (CDC 4.6) — null la
 *  retire. Validée côté serveur, l'objet vient du composant d'upload. */
export async function definirPhotoCategorie(id: number, image: unknown) {
  await requireStaff();
  const prisma = getPrisma();
  const parsed = imageProduitSchema.nullable().parse(image ?? null);
  await prisma.category.update({
    where: { id },
    data: { image: parsed ?? Prisma.DbNull },
  });
  await logAudit({
    action: parsed ? "categorie.photo" : "categorie.photo_retiree",
    entiteType: "Category",
    entiteId: id,
    apres: { image: parsed ? "definie" : null },
  });
  revaliderCategories();
}

export async function basculerCategorie(id: number) {
  await requireStaff();
  const prisma = getPrisma();
  const cat = await prisma.category.findUniqueOrThrow({ where: { id } });
  await prisma.category.update({
    where: { id },
    data: { active: !cat.active },
  });
  await logAudit({
    action: cat.active ? "categorie.desactivee" : "categorie.activee",
    entiteType: "Category",
    entiteId: id,
    avant: { active: cat.active },
    apres: { active: !cat.active },
  });
  revaliderCategories();
}
