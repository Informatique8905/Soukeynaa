"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { logAudit } from "@/lib/audit";

const compteSchema = z.object({
  nom: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email(),
  motDePasse: z.string().min(8).max(100),
  role: z.enum(["vendeur", "admin"]),
});

/** Création d'un compte staff (vendeur ou admin) — réservée à l'admin.
 *  Le mot de passe initial est communiqué en main propre ; la personne
 *  peut le changer ensuite depuis son espace compte. */
export async function creerCompteStaff(formData: FormData): Promise<string | null> {
  await requireAdmin();
  const parsed = compteSchema.safeParse({
    nom: formData.get("nom"),
    email: formData.get("email"),
    motDePasse: formData.get("motDePasse"),
    role: formData.get("role"),
  });
  if (!parsed.success) return parsed.error.issues[0]?.message ?? "Données invalides";
  const prisma = getPrisma();
  const existe = await prisma.user.findUnique({
    where: { email: parsed.data.email },
    select: { id: true },
  });
  if (existe) return "Un compte existe déjà avec cet email";
  const user = await prisma.user.create({
    data: {
      nom: parsed.data.nom,
      email: parsed.data.email,
      motDePasseHash: await bcrypt.hash(parsed.data.motDePasse, 12),
      role: parsed.data.role,
    },
  });
  await logAudit({
    action: "utilisateur.cree",
    entiteType: "User",
    entiteId: user.id,
    apres: { nom: user.nom, email: user.email, role: user.role },
  });
  revalidatePath("/admin/utilisateurs");
  return null;
}

/** Réinitialisation du mot de passe d'un compte staff par l'admin. */
export async function reinitialiserMotDePasse(
  id: number,
  formData: FormData
): Promise<string | null> {
  await requireAdmin();
  const motDePasse = String(formData.get("motDePasse") ?? "");
  if (motDePasse.length < 8 || motDePasse.length > 100)
    return "Mot de passe : 8 à 100 caractères";
  const prisma = getPrisma();
  const cible = await prisma.user.findUnique({ where: { id } });
  if (!cible || (cible.role !== "vendeur" && cible.role !== "admin"))
    return "Compte introuvable";
  await prisma.user.update({
    where: { id },
    data: {
      motDePasseHash: await bcrypt.hash(motDePasse, 12),
      tentativesEchec: 0,
      bloqueJusqua: null,
    },
  });
  await logAudit({
    action: "utilisateur.mdp_reinitialise",
    entiteType: "User",
    entiteId: id,
    avant: { email: cible.email },
  });
  revalidatePath("/admin/utilisateurs");
  return null;
}

async function compterAdminsActifs(prisma: ReturnType<typeof getPrisma>, exclureId?: number) {
  return prisma.user.count({
    where: { role: "admin", actif: true, ...(exclureId ? { NOT: { id: exclureId } } : {}) },
  });
}

/** Activation/désactivation — un compte désactivé ne peut plus se
 *  connecter mais tout son historique (audit) est conservé. */
export async function basculerActifUtilisateur(id: number): Promise<string | null> {
  const session = await requireAdmin();
  const prisma = getPrisma();
  if (Number(session.user?.id) === id)
    return "Impossible de désactiver votre propre compte";
  const cible = await prisma.user.findUnique({ where: { id } });
  if (!cible || (cible.role !== "vendeur" && cible.role !== "admin"))
    return "Compte introuvable";
  if (cible.actif && cible.role === "admin" && (await compterAdminsActifs(prisma, id)) === 0)
    return "Impossible : c'est le dernier administrateur actif";
  await prisma.user.update({ where: { id }, data: { actif: !cible.actif } });
  await logAudit({
    action: cible.actif ? "utilisateur.desactive" : "utilisateur.active",
    entiteType: "User",
    entiteId: id,
    avant: { actif: cible.actif },
    apres: { actif: !cible.actif },
  });
  revalidatePath("/admin/utilisateurs");
  return null;
}

/** Changement de rôle vendeur ↔ admin. */
export async function changerRoleUtilisateur(
  id: number,
  role: "vendeur" | "admin"
): Promise<string | null> {
  const session = await requireAdmin();
  const prisma = getPrisma();
  if (Number(session.user?.id) === id)
    return "Impossible de changer votre propre rôle";
  const cible = await prisma.user.findUnique({ where: { id } });
  if (!cible || (cible.role !== "vendeur" && cible.role !== "admin"))
    return "Compte introuvable";
  if (
    cible.role === "admin" &&
    role === "vendeur" &&
    (await compterAdminsActifs(prisma, id)) === 0
  )
    return "Impossible : c'est le dernier administrateur actif";
  await prisma.user.update({ where: { id }, data: { role } });
  await logAudit({
    action: "utilisateur.role",
    entiteType: "User",
    entiteId: id,
    avant: { role: cible.role },
    apres: { role },
  });
  revalidatePath("/admin/utilisateurs");
  return null;
}
