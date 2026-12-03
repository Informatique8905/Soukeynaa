import Link from "next/link";
import { getPrisma } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { dateHeureFr } from "@/lib/format";
import { libelleAction, lienEntite, resumeChangement } from "@/lib/journal";
import {
  EnTetePage,
  Panneau,
  Pastille,
  Vide,
  lien,
} from "@/components/admin/ui";

const PAR_PAGE = 100;

/** Journal d'activité — signature « visa » de chaque action staff :
 *  qui (nom), quoi (action + détail avant/après), quand (date et heure).
 *  Réservé à l'admin. */
export default async function PageJournal({
  searchParams,
}: {
  searchParams: Promise<{ auteur?: string; type?: string; page?: string }>;
}) {
  await requireAdmin();
  const { auteur, type, page } = await searchParams;
  const prisma = getPrisma();

  const auteurId = Number.isInteger(Number(auteur)) && Number(auteur) > 0 ? Number(auteur) : null;
  const pageNum = Math.max(1, Number(page) || 1);

  const where = {
    ...(auteurId ? { auteurId } : {}),
    ...(type ? { entiteType: type } : {}),
  };

  const [entrees, auteurs, types, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (pageNum - 1) * PAR_PAGE,
      take: PAR_PAGE,
    }),
    prisma.user.findMany({
      where: { auditLogs: { some: {} } },
      select: { id: true, nom: true },
      orderBy: { nom: "asc" },
    }),
    prisma.auditLog.findMany({
      select: { entiteType: true },
      distinct: ["entiteType"],
    }),
    prisma.auditLog.count({ where }),
  ]);

  const nbPages = Math.ceil(total / PAR_PAGE);
  const lienFiltre = (params: Record<string, string | undefined>) => {
    const q = new URLSearchParams();
    const fusion = { auteur, type, page: undefined as string | undefined, ...params };
    for (const [k, v] of Object.entries(fusion)) if (v) q.set(k, v);
    const s = q.toString();
    return s ? `/admin/journal?${s}` : "/admin/journal";
  };

  const tonEntite: Record<string, "vert" | "bleu" | "rouge" | "gris"> = {
    Order: "vert",
    Payment: "vert",
    Product: "bleu",
    Promotion: "bleu",
    Category: "bleu",
    User: "rouge",
  };

  return (
    <div className="flex flex-col gap-6">
      <EnTetePage
        titre="Journal d'activité"
        description={`${total} action${total > 1 ? "s" : ""} tracée${total > 1 ? "s" : ""} — chaque validation, modification ou suppression est signée : nom, date et heure.`}
      />

      {/* Filtres */}
      <div className="flex flex-wrap items-center gap-1.5">
        <Link
          href={lienFiltre({ auteur: undefined, type: undefined })}
          aria-current={!auteurId && !type ? "page" : undefined}
          className={`inline-flex h-9 items-center rounded-lg border px-3.5 text-xs font-medium transition-colors ${
            !auteurId && !type
              ? "border-vert bg-vert text-white shadow-sm"
              : "border-border bg-white text-muted-foreground hover:border-vert/40 hover:text-foreground"
          }`}
        >
          Tout
        </Link>
        {auteurs.map((a) => (
          <Link
            key={a.id}
            href={lienFiltre({ auteur: String(a.id) })}
            aria-current={auteurId === a.id ? "page" : undefined}
            className={`inline-flex h-9 items-center rounded-lg border px-3.5 text-xs font-medium transition-colors ${
              auteurId === a.id
                ? "border-vert bg-vert text-white shadow-sm"
                : "border-border bg-white text-muted-foreground hover:border-vert/40 hover:text-foreground"
            }`}
          >
            {a.nom}
          </Link>
        ))}
        <span aria-hidden className="mx-1 h-5 w-px bg-border" />
        {types.map((t) => (
          <Link
            key={t.entiteType}
            href={lienFiltre({ type: t.entiteType })}
            aria-current={type === t.entiteType ? "page" : undefined}
            className={`inline-flex h-9 items-center rounded-lg border px-3.5 text-xs font-medium transition-colors ${
              type === t.entiteType
                ? "border-vert bg-vert text-white shadow-sm"
                : "border-border bg-white text-muted-foreground hover:border-vert/40 hover:text-foreground"
            }`}
          >
            {t.entiteType}
          </Link>
        ))}
      </div>

      <Panneau corps="p-0">
        {entrees.length === 0 ? (
          <Vide titre="Aucune action tracée">
            Les actions du staff apparaîtront ici avec nom, date et heure.
          </Vide>
        ) : (
          <div className="overflow-x-auto">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Date et heure</th>
                  <th>Qui</th>
                  <th>Action</th>
                  <th>Détail</th>
                  <th>Entité</th>
                </tr>
              </thead>
              <tbody>
                {entrees.map((e) => {
                  const href = lienEntite(e.entiteType, e.entiteId);
                  const resume = resumeChangement(e.avant, e.apres);
                  return (
                    <tr key={e.id}>
                      <td className="whitespace-nowrap text-xs text-muted-foreground tabular-nums">
                        {dateHeureFr(e.createdAt)}
                      </td>
                      <td className="font-medium">{e.auteurNom}</td>
                      <td>{libelleAction(e.action)}</td>
                      <td className="max-w-xs truncate text-xs text-muted-foreground" title={resume}>
                        {resume || "—"}
                        {e.motif && (
                          <span className="block italic">Motif : {e.motif}</span>
                        )}
                      </td>
                      <td>
                        <span className="inline-flex items-center gap-1.5">
                          <Pastille ton={tonEntite[e.entiteType] ?? "gris"}>
                            {e.entiteType}
                          </Pastille>
                          {href ? (
                            <Link href={href} className={`${lien} text-xs`}>
                              #{e.entiteId}
                            </Link>
                          ) : (
                            <span className="text-xs text-muted-foreground">#{e.entiteId}</span>
                          )}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panneau>

      {nbPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          {pageNum > 1 && (
            <Link href={lienFiltre({ auteur, type, page: String(pageNum - 1) })} className={lien}>
              ← Plus récent
            </Link>
          )}
          <span className="text-xs text-muted-foreground tabular-nums">
            Page {pageNum} / {nbPages}
          </span>
          {pageNum < nbPages && (
            <Link href={lienFiltre({ auteur, type, page: String(pageNum + 1) })} className={lien}>
              Plus ancien →
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
