import Link from "next/link";
import { getPrisma } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { auth } from "@/auth";
import { dateHeureFr } from "@/lib/format";
import {
  creerCompteStaff,
  reinitialiserMotDePasse,
  basculerActifUtilisateur,
  changerRoleUtilisateur,
} from "./actions";
import {
  NouveauCompte,
  ReinitialiserMdp,
  BasculerUtilisateur,
} from "./ActionsUtilisateur";
import {
  CarteListe,
  EnTetePage,
  Panneau,
  Pastille,
  Vide,
} from "@/components/admin/ui";

export default async function PageUtilisateurs() {
  await requireAdmin();
  const session = await auth();
  const moiId = Number(session?.user?.id);
  const prisma = getPrisma();

  const utilisateurs = await prisma.user.findMany({
    where: { role: { in: ["admin", "vendeur"] } },
    orderBy: [{ actif: "desc" }, { role: "asc" }, { nom: "asc" }],
    select: {
      id: true,
      nom: true,
      email: true,
      role: true,
      actif: true,
      createdAt: true,
      _count: { select: { auditLogs: true } },
    },
  });

  // Dernière action tracée par compte — l'admin voit d'un coup d'œil
  // qui travaille encore et quand chacun est intervenu pour la dernière fois.
  const dernieres = await prisma.auditLog.groupBy({
    by: ["auteurId"],
    _max: { createdAt: true },
  });
  const derniereParAuteur = new Map(
    dernieres.map((d) => [d.auteurId, d._max.createdAt])
  );

  const actionsDe = (u: (typeof utilisateurs)[number]) => (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      {u.id !== moiId && (
        <BasculerUtilisateur
          nom={u.nom}
          label={u.role === "admin" ? "Rétrograder vendeur" : "Promouvoir admin"}
          confirmation={
            u.role === "admin"
              ? `Rétrograder {nom} en vendeur ? Il perdra l'accès aux paramètres, rapports et comptes.`
              : `Promouvoir {nom} administrateur ? Il aura accès à TOUT, y compris les comptes et les rapports.`
          }
          action={changerRoleUtilisateur.bind(
            null,
            u.id,
            u.role === "admin" ? "vendeur" : "admin"
          )}
        />
      )}
      <ReinitialiserMdp
        nom={u.nom}
        action={reinitialiserMotDePasse.bind(null, u.id)}
      />
      {u.id !== moiId && (
        <BasculerUtilisateur
          nom={u.nom}
          variante={u.actif ? "danger" : "secondaire"}
          label={u.actif ? "Désactiver" : "Réactiver"}
          confirmation={
            u.actif
              ? `Désactiver le compte de {nom} ? Il ne pourra plus se connecter — son historique est conservé.`
              : `Réactiver le compte de {nom} ?`
          }
          action={basculerActifUtilisateur.bind(null, u.id)}
        />
      )}
    </div>
  );

  const pastilleRole = (u: (typeof utilisateurs)[number]) =>
    u.role === "admin" ? (
      <Pastille ton="bleu">Admin</Pastille>
    ) : (
      <Pastille ton="vert">Vendeur</Pastille>
    );

  const vide = (
    <Vide titre="Aucun compte staff">
      Créez un compte vendeur pour déléguer les ventes et le catalogue.
    </Vide>
  );

  return (
    <div className="flex flex-col gap-6">
      <EnTetePage
        titre="Utilisateurs"
        description="Comptes d'accès à l'administration — le vendeur gère les ventes et le catalogue, chacune de ses actions est signée dans le journal d'activité."
        actions={<NouveauCompte action={creerCompteStaff} />}
      />

      {/* Mobile : cartes */}
      <div className="space-y-3 md:hidden">
        {utilisateurs.map((u) => (
          <CarteListe key={u.id} className={u.actif ? "" : "opacity-60"}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-semibold">
                  {u.nom}
                  {u.id === moiId && (
                    <span className="ml-1.5 text-xs font-normal text-muted-foreground">(vous)</span>
                  )}
                </p>
                <p className="truncate text-xs text-muted-foreground">{u.email}</p>
              </div>
              <span className="flex shrink-0 gap-1.5">
                {pastilleRole(u)}
                {!u.actif && <Pastille ton="rouge">Inactif</Pastille>}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground tabular-nums">
              <Link href={`/admin/journal?auteur=${u.id}`} className="underline-offset-4 hover:underline">
                {u._count.auditLogs} action{u._count.auditLogs > 1 ? "s" : ""} tracée{u._count.auditLogs > 1 ? "s" : ""}
              </Link>
              {derniereParAuteur.get(u.id) && (
                <> · dernière le {dateHeureFr(derniereParAuteur.get(u.id)!)}</>
              )}
            </p>
            <div className="mt-3 flex justify-end border-t border-border pt-3">{actionsDe(u)}</div>
          </CarteListe>
        ))}
        {utilisateurs.length === 0 && <CarteListe className="p-0">{vide}</CarteListe>}
      </div>

      {/* Desktop : tableau */}
      <Panneau corps="p-0" className="hidden md:block">
        {utilisateurs.length === 0 ? (
          vide
        ) : (
          <div className="overflow-x-auto">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Nom</th>
                  <th>Email</th>
                  <th>Rôle</th>
                  <th className="num">Actions tracées</th>
                  <th>Dernière activité</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {utilisateurs.map((u) => (
                  <tr key={u.id} className={u.actif ? undefined : "opacity-60"}>
                    <td className="font-medium">
                      {u.nom}
                      {u.id === moiId && (
                        <span className="ml-1.5 text-xs font-normal text-muted-foreground">(vous)</span>
                      )}
                      {!u.actif && (
                        <span className="ml-1.5"><Pastille ton="rouge">Inactif</Pastille></span>
                      )}
                    </td>
                    <td className="text-muted-foreground">{u.email}</td>
                    <td>{pastilleRole(u)}</td>
                    <td className="num tabular-nums">
                      <Link href={`/admin/journal?auteur=${u.id}`} className="underline-offset-4 hover:underline">
                        {u._count.auditLogs}
                      </Link>
                    </td>
                    <td className="text-xs text-muted-foreground tabular-nums">
                      {derniereParAuteur.get(u.id)
                        ? dateHeureFr(derniereParAuteur.get(u.id)!)
                        : "jamais"}
                    </td>
                    <td>{actionsDe(u)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panneau>
    </div>
  );
}
