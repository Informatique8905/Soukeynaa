// Libellés humains du journal d'activité — chaque action tracée (CDC 14.7)
// est traduite en français clair pour la signature « visa » : qui, quoi, quand.
import { dateHeureFr } from "@/lib/format";

const LABELS: Record<string, string> = {
  "categorie.creee": "Catégorie créée",
  "categorie.modifiee": "Catégorie modifiée",
  "categorie.public": "Public de la catégorie changé",
  "categorie.suggestions": "Suggestions de catégorie modifiées",
  "categorie.supprimee": "Catégorie supprimée",
  "categorie.photo": "Photo de catégorie définie",
  "categorie.photo_retiree": "Photo de catégorie retirée",
  "commande.statut": "Statut de commande changé",
  "commande.delai_livraison": "Délai de livraison renseigné",
  "commande.note_interne": "Note interne modifiée",
  "commande.bon_renvoye": "Bon de commande renvoyé au client",
  "utilisateur.connexion": "Connexion à l'administration",
  "commune.creee": "Commune créée",
  "parametres.modifies": "Paramètres modifiés",
  "paiement.valide_manuellement": "Paiement validé manuellement",
  "paiement.rejete_manuellement": "Paiement rejeté manuellement",
  "produit.cree": "Produit créé",
  "produit.modifie": "Produit modifié",
  "produit.supprime": "Produit supprimé",
  "produit.publie": "Produit publié",
  "produit.brouillon": "Produit dépublié",
  "produit.desactive": "Produit désactivé",
  "promotion.creee": "Promotion créée",
  "promotion.modifiee": "Promotion modifiée",
  "promotion.supprimee": "Promotion supprimée",
  "promotion.arretee": "Promotion arrêtée",
  "promotion.activee": "Promotion réactivée",
  "promotion.arret-groupe": "Promotions terminées arrêtées",
  "securite.totp_active": "Double authentification activée",
  "securite.totp_desactive": "Double authentification désactivée",
  "securite.codes_regeneres": "Codes de secours régénérés",
  "tarif_commune.modifie": "Tarif de livraison modifié",
  "utilisateur.cree": "Compte staff créé",
  "utilisateur.mdp_reinitialise": "Mot de passe réinitialisé",
  "utilisateur.role": "Rôle changé",
  "utilisateur.desactive": "Compte désactivé",
  "utilisateur.active": "Compte réactivé",
  "stock.modifie": "Stock ajusté manuellement",
};

export function libelleAction(action: string): string {
  return LABELS[action] ?? action.replace(/[._]/g, " ");
}

const ENTITE_LIENS: Record<string, (id: number) => string | null> = {
  Order: (id) => `/admin/commandes/${id}`,
  Product: (id) => `/admin/produits/${id}`,
  Promotion: () => "/admin/promotions",
  Category: () => "/admin/categories",
  Payment: () => "/admin/paiements",
  User: () => "/admin/utilisateurs",
  Commune: () => "/admin/communes",
  Settings: () => "/admin/parametres",
};

export function lienEntite(entiteType: string, entiteId: number): string | null {
  return ENTITE_LIENS[entiteType]?.(entiteId) ?? null;
}

/** Résumé court d'un changement avant → après pour affichage dans le
 *  journal : « statut : payee → en_preparation ». Les valeurs longues
 *  sont tronquées ; les objets vides ne produisent rien. */
export function resumeChangement(avant: unknown, apres: unknown): string {
  const a = (avant ?? {}) as Record<string, unknown>;
  const b = (apres ?? {}) as Record<string, unknown>;
  const cles = [...new Set([...Object.keys(a), ...Object.keys(b)])];
  const fmt = (v: unknown): string => {
    if (v == null) return "—";
    if (typeof v === "boolean") return v ? "oui" : "non";
    const s = String(v);
    return s.length > 24 ? `${s.slice(0, 24)}…` : s;
  };
  return cles
    .slice(0, 4)
    .map((cle) => {
      if (!(cle in a)) return `${cle} : ${fmt(b[cle])}`;
      if (!(cle in b) || fmt(a[cle]) === fmt(b[cle])) return `${cle} : ${fmt(a[cle])}`;
      return `${cle} : ${fmt(a[cle])} → ${fmt(b[cle])}`;
    })
    .join(" · ");
}

export { dateHeureFr };
