import { getPrisma } from "@/lib/db";
import { dateHeureFr } from "@/lib/format";
import { libelleAction, resumeChangement } from "@/lib/journal";
import { Panneau } from "@/components/admin/ui";

/** Signature « visa » d'une entité : qui a validé, modifié ou supprimé,
 *  avec la date et l'heure de chaque intervention. Affiché sur la fiche
 *  commande/produit — le journal global reprend les mêmes entrées. */
export async function HistoriqueEntite({
  entiteType,
  entiteId,
  inclure,
}: {
  entiteType: string;
  entiteId: number;
  /** Entités liées à fusionner — ex. les paiements d'une commande. */
  inclure?: { entiteType: string; entiteIds: number[] };
}) {
  const entrees = await getPrisma().auditLog.findMany({
    where: inclure?.entiteIds.length
      ? {
          OR: [
            { entiteType, entiteId },
            { entiteType: inclure.entiteType, entiteId: { in: inclure.entiteIds } },
          ],
        }
      : { entiteType, entiteId },
    orderBy: { createdAt: "desc" },
    take: 30,
  });
  if (entrees.length === 0) return null;

  return (
    <Panneau
      titre="Historique des interventions"
      description="Chaque action est signée : nom, date et heure."
    >
      <ol className="relative space-y-4 border-l border-border pl-5">
        {entrees.map((e) => {
          const resume = resumeChangement(e.avant, e.apres);
          return (
            <li key={e.id} className="relative">
              <span
                aria-hidden
                className="absolute -left-[26px] top-1.5 size-2.5 rounded-full bg-vert ring-4 ring-vert-clair"
              />
              <p className="text-sm">
                <span className="font-semibold">{e.auteurNom}</span>{" "}
                <span className="text-muted-foreground">— {libelleAction(e.action)}</span>
              </p>
              {resume && (
                <p className="mt-0.5 text-xs text-muted-foreground">{resume}</p>
              )}
              {e.motif && (
                <p className="mt-0.5 text-xs italic text-muted-foreground">
                  Motif : {e.motif}
                </p>
              )}
              <p className="mt-0.5 text-xs text-muted-foreground/80 tabular-nums">
                {dateHeureFr(e.createdAt)}
              </p>
            </li>
          );
        })}
      </ol>
    </Panneau>
  );
}
