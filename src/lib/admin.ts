import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { getPrisma } from "@/lib/db";

// Rôles et périmètres (CDC 13 — extension vendeur) :
// - admin   : tout l'espace /admin, y compris paramètres, rapports,
//             communes, utilisateurs et journal d'activité
// - vendeur : pilotage (tableau de bord), ventes (commandes, paiements),
//             catalogue (produits, catégories, promotions) et sa sécurité
//             personnelle (2FA) — rien d'autre
export type RoleStaff = "admin" | "vendeur";

/** Ancienneté maximale de la connexion pour l'espace staff (8 h — une
 *  journée de travail). Le JWT reste valide 7 j pour la boutique, mais un
 *  cookie ancien ne doit jamais suffire à rouvrir l'administration sans
 *  ressaisir le mot de passe — coller l'URL /admin sur une autre machine
 *  ou y revenir le lendemain exige une nouvelle connexion. */
const SESSION_STAFF_MS = 8 * 60 * 60 * 1000;

/** Session utilisable pour l'espace staff : connexion de moins de 8 h.
 *  requireStaff redirige vers la connexion ; les sondes API répondent
 *  403 avec le même critère — un vieux JWT ne suffit jamais. */
export function sessionStaffFraiche(session: {
  connexionLe?: number;
} | null): boolean {
  return (
    !!session?.connexionLe &&
    Date.now() - session.connexionLe <= SESSION_STAFF_MS
  );
}

/** Exige une session admin OU vendeur — sinon redirection connexion.
 *  Le rôle et le flag actif sont REVÉRIFIÉS en base : le JWT peut rester
 *  valide plusieurs jours après une rétrogradation ou une désactivation,
 *  il ne fait pas foi seul. */
export async function requireStaff() {
  const session = await auth();
  if (!session?.user) {
    redirect("/connexion?callbackUrl=/admin");
  }
  const user = await getPrisma().user.findUnique({
    where: { id: Number(session.user.id) },
    select: { role: true, actif: true },
  });
  // Connecté mais hors staff (client, rôle rétrogradé ou compte désactivé) :
  // retour boutique plutôt que la page de connexion — renvoyer un utilisateur
  // déjà connecté vers /connexion créait une boucle connexion → /admin.
  if (!user?.actif || (user.role !== "admin" && user.role !== "vendeur")) {
    redirect("/");
  }
  // Session trop ancienne pour le staff : le JWT persiste côté boutique,
  // mais l'administration exige une authentification récente.
  if (!sessionStaffFraiche(session)) {
    redirect("/connexion?callbackUrl=/admin&session=expiree");
  }
  return { session, role: user.role as RoleStaff };
}

/** Exige le rôle admin — sections hors périmètre vendeur (paramètres,
 *  rapports, communes, utilisateurs, journal). */
export async function requireAdmin() {
  const { session, role } = await requireStaff();
  if (role !== "admin") {
    redirect("/admin");
  }
  return session;
}
