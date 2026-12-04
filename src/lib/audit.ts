import { auth } from "@/auth";
import { alerterActionSensibleVendeur } from "@/lib/email";
import { libelleAction, lienEntite, resumeChangement } from "@/lib/journal";
import { getPrisma } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";

interface AuditParams {
  action: string;
  entiteType: string;
  entiteId: number;
  avant?: unknown;
  apres?: unknown;
  motif?: string;
}

// Actions qui déclenchent une alerte email immédiate au propriétaire
// quand c'est un VENDEUR qui les exécute (l'admin est au courant de ses
// propres gestes). Les annulations de commande sont détectées via
// apres.statut.
const ACTIONS_SENSIBLES = new Set([
  "produit.supprime",
  "promotion.supprimee",
  "paiement.valide_manuellement",
  "paiement.rejete_manuellement",
  "utilisateur.desactive",
  "utilisateur.role",
  "utilisateur.mdp_reinitialise",
]);

function estSensible(action: string, apres: unknown): boolean {
  if (ACTIONS_SENSIBLES.has(action)) return true;
  return (
    action === "commande.statut" &&
    (apres as { statut?: string } | undefined)?.statut === "annulee"
  );
}

/** Journalisation des actions admin sensibles (CDC 10.13, 14.7). */
export async function logAudit({
  action,
  entiteType,
  entiteId,
  avant,
  apres,
  motif,
}: AuditParams) {
  const session = await auth();
  if (!session?.user) throw new Error("Action non authentifiée");
  const prisma = getPrisma();
  await prisma.auditLog.create({
    data: {
      auteurId: Number(session.user.id),
      auteurNom: session.user.name ?? "",
      action,
      entiteType,
      entiteId,
      avant: (avant ?? undefined) as Prisma.InputJsonValue | undefined,
      apres: (apres ?? undefined) as Prisma.InputJsonValue | undefined,
      motif: motif ?? null,
    },
  });
  // Alerte email immédiate au propriétaire si un vendeur fait une action
  // sensible — fire-and-forget : l'alerte ne doit jamais bloquer ni
  // casser l'action métier elle-même.
  if (session.user.role === "vendeur" && estSensible(action, apres)) {
    alerterActionSensibleVendeur({
      auteurNom: session.user.name ?? "",
      actionLibelle: libelleAction(action),
      detail: resumeChangement(avant, apres),
      lien: lienEntite(entiteType, entiteId),
    }).catch(() => {});
  }
}
