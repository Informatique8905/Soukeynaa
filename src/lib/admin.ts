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
