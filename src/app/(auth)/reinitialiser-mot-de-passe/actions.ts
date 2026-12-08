"use server";

import { headers } from "next/headers";
import { createHash } from "crypto";
import bcrypt from "bcryptjs";
import { getPrisma } from "@/lib/db";
import { resetMotDePasseSchema } from "@/lib/validation";
import { autorise, ipClient } from "@/lib/ratelimit";

// Consommation du jeton + nouveau mot de passe. Le jeton est consommé par
// updateMany conditionnel AVANT la mise à jour du compte : il ne peut
// servir qu'une fois, même si deux requêtes arrivent en même temps.
export async function reinitialiserMotDePasse(
  input: unknown
): Promise<{ ok: true } | { erreur: string }> {
  const ip = ipClient(await headers());
  if (!autorise(`reset-mdp-confirm:${ip}`, 10, 3600_000)) {
    return { erreur: "Trop de tentatives — réessayez plus tard" };
  }

  const parsed = resetMotDePasseSchema.safeParse(input);
  if (!parsed.success) {
    return {
      erreur: "Lien invalide ou mot de passe trop court (8 caractères min.)",
    };
  }
  const { jeton, motDePasse } = parsed.data;
  const tokenHash = createHash("sha256").update(jeton).digest("hex");

  const prisma = getPrisma();
  const r = await prisma.passwordResetToken.updateMany({
    where: { tokenHash, utiliseLe: null, expireLe: { gt: new Date() } },
    data: { utiliseLe: new Date() },
  });
  if (r.count === 0) {
    return {
      erreur:
        "Ce lien a expiré ou a déjà été utilisé — refaites une demande.",
    };
  }

  const jetonRow = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
    select: { userId: true },
  });
  if (!jetonRow) {
    return {
      erreur:
        "Ce lien a expiré ou a déjà été utilisé — refaites une demande.",
    };
  }

  const motDePasseHash = await bcrypt.hash(motDePasse, 12);
  await prisma.$transaction([
    prisma.user.update({
      where: { id: jetonRow.userId },
      data: {
        motDePasseHash,
        // Le blocage éventuel est levé : le titulaire vient de prouver
        // l'accès à sa boîte mail.
        tentativesEchec: 0,
        bloqueJusqua: null,
      },
    }),
    // Les autres liens encore actifs du compte deviennent inutilisables.
    prisma.passwordResetToken.updateMany({
      where: { userId: jetonRow.userId, utiliseLe: null },
      data: { utiliseLe: new Date() },
    }),
  ]);
  // Limite connue : les sessions JWT déjà ouvertes (7 j client, 8 h pour
  // le staff) restent valides jusqu'à leur propre expiration — le JWT
  // stateless ne permet pas de révocation sans état serveur.
  return { ok: true };
}
