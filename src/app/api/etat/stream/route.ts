import { cookies } from "next/headers";
import { auth } from "@/auth";
import { getPrisma } from "@/lib/db";
import { sessionStaffFraiche } from "@/lib/admin";
import { verifierIdsCommandes, COOKIE_COMMANDES } from "@/lib/ownership";
import { autorise, ipClient } from "@/lib/ratelimit";
import { bus, EVT, type Changement } from "@/lib/events";

export const dynamic = "force-dynamic";

// Flux SSE d'actualisation temps réel : le serveur pousse « maj » dès
// qu'une commande ou un paiement change — l'écran se rafraîchit en <1 s.
// Filtrage par portée : scope=admin (rôle admin) reçoit tout ;
// scope=commandes ne reçoit que les événements des commandes du client
// (session ou cookie signé — même règle de propriété que /api/etat) ;
// scope=catalogue est public et ne reçoit que les changements de données
// boutique (produits, stock, catégories, promos, communes, paramètres).
// Heartbeat 25 s + borne 10 min (le client EventSource reconnecte seul).
export async function GET(req: Request) {
  // Chaque connexion vit jusqu'à 10 min (listener + heartbeat) : borne
  // par IP contre l'épuisement de ressources par ouverture en masse.
  if (!autorise(`stream:${ipClient(req)}`, 20, 60_000)) {
    return new Response("Trop de connexions", { status: 429 });
  }
  const scope = new URL(req.url).searchParams.get("scope");
  const prisma = getPrisma();

  let concerne: (e: Changement) => Promise<boolean>;

  if (scope === "admin") {
    const session = await auth();
    const staff =
      session?.user?.role === "admin" || session?.user?.role === "vendeur";
    // Connexion récente exigée, comme requireStaff — un vieux JWT
    // (7 j) ne doit pas suffire à ouvrir le flux d'administration.
    if (!staff || !sessionStaffFraiche(session)) {
      return new Response("Non autorisé", { status: 403 });
    }
    concerne = async () => true;
  } else if (scope === "commandes") {
    const [session, store] = await Promise.all([auth(), cookies()]);
    const userId = session?.user?.id ? Number(session.user.id) : null;
    const ids = new Set(
      verifierIdsCommandes(store.get(COOKIE_COMMANDES)?.value)
    );
    concerne = async (e) => {
      if (e.clientUserId != null && userId !== null) {
        return e.clientUserId === userId;
      }
      if (e.commandeId == null) return false;
      if (ids.has(e.commandeId)) return true;
      // Événement sans clientUserId : vérification ponctuelle en base
      if (userId === null) return false;
      const o = await prisma.order.findUnique({
        where: { id: e.commandeId },
        select: { clientUserId: true },
      });
      return o?.clientUserId === userId;
    };
  } else if (scope === "catalogue") {
    // Public : aucune donnée dans l'événement, juste le signal « maj » —
    // filtré aux seuls changements catalogue pour ne pas réveiller tous
    // les visiteurs à chaque commande.
    concerne = async (e) => e.catalogue === true;
  } else {
    return new Response("scope invalide", { status: 400 });
  }

  const stream = new ReadableStream({
    start(controller) {
      const enc = new TextEncoder();
      const push = (d: string) => {
        try {
          controller.enqueue(enc.encode(`data: ${d}\n\n`));
        } catch {
          /* flux déjà fermé */
        }
      };
      push("pret");

      const abonne = (e: Changement) => {
        concerne(e)
          .then((ok) => {
            if (ok) push("maj");
          })
          .catch(() => {});
      };
      bus.on(EVT, abonne);

      const ping = setInterval(() => push("ping"), 25_000);
      const fin = setTimeout(menage, 10 * 60 * 1000);
      function menage() {
        clearInterval(ping);
        clearTimeout(fin);
        bus.off(EVT, abonne);
        try {
          controller.close();
        } catch {
          /* déjà fermé */
        }
      }
      req.signal.addEventListener("abort", menage);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no", // pas de tampon proxy (Railway/nginx)
    },
  });
}
