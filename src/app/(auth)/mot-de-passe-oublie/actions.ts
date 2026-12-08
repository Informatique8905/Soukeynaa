"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { createHash, randomBytes } from "crypto";
import { getPrisma } from "@/lib/db";
import { demandeResetSchema } from "@/lib/validation";
import { autorise, ipClient } from "@/lib/ratelimit";
import { envoyerLienReinitialisation } from "@/lib/email";

const DUREE_JETON_MIN = 30;
const MAX_PAR_COMPTE_HEURE = 3;

// Demande de lien de réinitialisation : la réponse est IDENTIQUE que le
// compte existe ou non — le formulaire ne doit jamais révéler quelles
// adresses ont un compte.
export async function demanderReinitialisation(
  input: unknown
): Promise<{ ok: true } | { erreur: string }> {
  // 5 demandes / heure / IP : chaque demande envoyée coûte un email et
  // l'endpoint ne doit pas servir à spammer la boîte d'un tiers.
  const ip = ipClient(await headers());
  if (!autorise(`reset-mdp:${ip}`, 5, 3600_000)) {
    return { erreur: "Trop de demandes — réessayez plus tard" };
  }

  const parsed = demandeResetSchema.safeParse(input);
  if (!parsed.success) {
    return { erreur: "Adresse email invalide" };
  }

  const prisma = getPrisma();
  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email },
    select: { id: true, nom: true, email: true, actif: true, role: true },
  });
  // Clients uniquement : les comptes staff sont réinitialisés par
  // l'admin (flux dédié tracé dans le journal) — le self-service public
  // ne doit pas devenir un chemin vers un compte privilégié.
  if (!user || !user.actif || user.role !== "client") return { ok: true };

  // Borne par compte : des IPs tournantes ne doivent pas pouvoir noyer
  // la boîte d'un utilisateur de liens.
  const recent = await prisma.passwordResetToken.count({
    where: {
      userId: user.id,
      createdAt: { gt: new Date(Date.now() - 3600_000) },
    },
  });
  if (recent >= MAX_PAR_COMPTE_HEURE) return { ok: true };

  // Seul le haché SHA-256 est stocké — une lecture de la table ne donne
  // aucun jeton utilisable (même principe que codesSecours).
  const jeton = randomBytes(32).toString("hex");
  await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash: createHash("sha256").update(jeton).digest("hex"),
      expireLe: new Date(Date.now() + DUREE_JETON_MIN * 60_000),
    },
  });

  const base = (process.env.AUTH_URL ?? "").replace(/\/+$/, "");
  // after() : la réponse part vite tout en garantissant l'envoi en
  // serverless (même raisonnement que les emails de commande).
  after(() =>
    envoyerLienReinitialisation({
      email: user.email,
      nom: user.nom,
      url: `${base}/reinitialiser-mot-de-passe?jeton=${jeton}`,
    }).catch(() => {})
  );
  return { ok: true };
}
