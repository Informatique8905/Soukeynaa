"use server";

import { revalidatePath, updateTag } from "next/cache";
import { getPrisma } from "@/lib/db";
import { requireStaff } from "@/lib/admin";
import { logAudit } from "@/lib/audit";
import { signalerChangement } from "@/lib/events";

// Lecture + validation commune à la création et à la modification
// (CDC 6.5 : l'admin crée, modifie et arrête les réductions).
function lirePromo(formData: FormData) {
  const nom = String(formData.get("nom") ?? "").trim();
  const type = String(formData.get("type"));
  const valeur = Number(formData.get("valeur"));
  const portee = String(formData.get("portee"));
  const debut = new Date(String(formData.get("debut")));
  const fin = new Date(String(formData.get("fin")));
  const ids = String(formData.get("cibleIds") ?? "")
    .split(",")
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0);

  if (!nom || isNaN(valeur) || valeur <= 0) throw new Error("Données invalides");
  if (type === "pourcentage" && valeur > 100)
    throw new Error("Pourcentage > 100");
  if (!(fin > debut)) throw new Error("La fin doit être après le début");
  if (type !== "pourcentage" && type !== "montant")
    throw new Error("Type invalide");
  if (portee !== "produits" && portee !== "categories")
    throw new Error("Portée invalide");
  if (!ids.length) throw new Error("Ciblez au moins un élément");

  return {
    nom,
    type: type as "pourcentage" | "montant",
    valeur,
    portee: portee as "produits" | "categories",
    produitIds: portee === "produits" ? ids : [],
    categorieIds: portee === "categories" ? ids : [],
    debut,
    fin,
  };
}

export async function creerPromotion(formData: FormData) {
  await requireStaff();
  const data = lirePromo(formData);
  const promo = await getPrisma().promotion.create({
    data: { ...data, active: true },
  });
  await logAudit({
    action: "promotion.creee",
    entiteType: "Promotion",
    entiteId: promo.id,
    apres: {
      nom: data.nom,
      type: data.type,
      valeur: data.valeur,
      debut: data.debut,
      fin: data.fin,
    },
  });
  revalidatePath("/admin/promotions");
  updateTag("catalogue");
  signalerChangement({ catalogue: true });
}

export async function modifierPromotion(id: number, formData: FormData) {
  await requireStaff();
  const prisma = getPrisma();
  const avant = await prisma.promotion.findUniqueOrThrow({ where: { id } });
  const data = lirePromo(formData);
  // L'état active/arrêtée est préservé : la bascule reste l'action dédiée.
  await prisma.promotion.update({ where: { id }, data });
  await logAudit({
    action: "promotion.modifiee",
    entiteType: "Promotion",
    entiteId: id,
    avant: {
      nom: avant.nom,
      type: avant.type,
      valeur: avant.valeur,
      portee: avant.portee,
      debut: avant.debut,
      fin: avant.fin,
    },
    apres: {
      nom: data.nom,
      type: data.type,
      valeur: data.valeur,
      portee: data.portee,
      debut: data.debut,
      fin: data.fin,
    },
  });
  revalidatePath("/admin/promotions");
  updateTag("catalogue");
  signalerChangement({ catalogue: true });
}

/** Arrête en une fois toutes les promos arrivées à leur fin mais encore
 *  marquées actives — updateMany conditionnel, atomique. */
export async function arreterTerminees() {
  await requireStaff();
  const prisma = getPrisma();
  const res = await prisma.promotion.updateMany({
    where: { active: true, fin: { lt: new Date() } },
    data: { active: false },
  });
  if (res.count > 0) {
    await logAudit({
      action: "promotion.arret-groupe",
      entiteType: "Promotion",
      entiteId: 0,
      apres: { nombre: res.count },
    });
  }
  revalidatePath("/admin/promotions");
  updateTag("catalogue");
  signalerChangement({ catalogue: true });
}

/** Suppression définitive d'une promotion — aucune FK ne la référence
 *  (les prix appliqués sont recalculés à la volée, rien n'est figé sur
 *  les commandes). Renvoie un message d'erreur ou null. */
export async function supprimerPromotion(id: number): Promise<string | null> {
  await requireStaff();
  const prisma = getPrisma();
  const promo = await prisma.promotion.findUnique({ where: { id } });
  if (!promo) return "Promotion introuvable";
  await prisma.promotion.delete({ where: { id } });
  await logAudit({
    action: "promotion.supprimee",
    entiteType: "Promotion",
    entiteId: id,
    avant: {
      nom: promo.nom,
      type: promo.type,
      valeur: promo.valeur,
      debut: promo.debut,
      fin: promo.fin,
    },
  });
  revalidatePath("/admin/promotions");
  updateTag("catalogue");
  signalerChangement({ catalogue: true });
  return null;
}

export async function basculerPromotion(id: number) {
  await requireStaff();
  const prisma = getPrisma();
  const p = await prisma.promotion.findUniqueOrThrow({ where: { id } });
  await prisma.promotion.update({
    where: { id },
    data: { active: !p.active },
  });
  await logAudit({
    action: p.active ? "promotion.arretee" : "promotion.activee",
    entiteType: "Promotion",
    entiteId: id,
    avant: { active: p.active },
    apres: { active: !p.active },
  });
  revalidatePath("/admin/promotions");
  updateTag("catalogue");
  signalerChangement({ catalogue: true });
}
