"use server";

import QRCode from "qrcode";
import { getPrisma } from "@/lib/db";
import { requireStaff } from "@/lib/admin";
import { logAudit } from "@/lib/audit";
import {
  genererSecretTotp,
  genererCodesSecours,
  indexCodeSecours,
  uriTotp,
  verifierTotp,
} from "@/lib/totp";

type Resultat<T extends object = object> = T | { erreur: string };

async function adminCourant() {
  const { session } = await requireStaff();
  const user = await getPrisma().user.findUnique({
    where: { id: Number(session.user.id) },
    select: {
      id: true,
      email: true,
      totpSecret: true,
      totpActif: true,
      codesSecours: true,
    },
  });
  if (!user) return { erreur: "Utilisateur introuvable" };
  return user;
}

/** Étape 1 : génère un secret (inerte) + son QR — rien n'est activé tant
 *  qu'un premier code valide n'a pas confirmé l'enrôlement. */
export async function preparerTotp(): Promise<
  Resultat<{ secret: string; qr: string }>
> {
  const user = await adminCourant();
  if ("erreur" in user) return user;
  if (user.totpActif) return { erreur: "La 2FA est déjà activée" };
  const secret = genererSecretTotp();
  await getPrisma().user.update({
    where: { id: user.id },
    data: { totpSecret: secret },
  });
  const qr = await QRCode.toDataURL(uriTotp(secret, user.email), {
    width: 220,
    margin: 1,
  });
  return { secret, qr };
}

/** Étape 2 : confirme l'enrôlement avec le premier code — active la 2FA
 *  et émet les codes de secours (retournés une seule fois, en clair). */
export async function activerTotp(
  code: string,
): Promise<Resultat<{ codes: string[] }>> {
  const user = await adminCourant();
  if ("erreur" in user) return user;
  if (user.totpActif) return { erreur: "La 2FA est déjà activée" };
  if (!user.totpSecret) {
    return { erreur: "Générez d'abord le QR code" };
  }
  if (!verifierTotp(user.totpSecret, code)) {
    return { erreur: "Code incorrect — vérifiez l'heure du téléphone" };
  }
  const { codes, haches } = genererCodesSecours();
  await getPrisma().user.update({
    where: { id: user.id },
    data: { totpActif: true, codesSecours: { set: haches } },
  });
  await logAudit({ action: "securite.totp_active", entiteType: "User", entiteId: user.id });
  return { codes };
}

/** Désactive la 2FA — exige un code TOTP courant ou un code de secours. */
export async function desactiverTotp(
  code: string,
): Promise<Resultat<{ ok: true }>> {
  const user = await adminCourant();
  if ("erreur" in user) return user;
  if (!user.totpActif || !user.totpSecret) {
    return { erreur: "La 2FA n'est pas activée" };
  }
  const ok = verifierTotp(user.totpSecret, code)
    || indexCodeSecours(user.codesSecours, code) !== -1;
  if (!ok) return { erreur: "Code incorrect" };
  await getPrisma().user.update({
    where: { id: user.id },
    data: { totpActif: false, totpSecret: null, codesSecours: { set: [] } },
  });
  await logAudit({ action: "securite.totp_desactive", entiteType: "User", entiteId: user.id });
  return { ok: true };
}

/** Régénère les 8 codes de secours — exige un code TOTP courant. */
export async function regenererCodesSecours(
  code: string,
): Promise<Resultat<{ codes: string[] }>> {
  const user = await adminCourant();
  if ("erreur" in user) return user;
  if (!user.totpActif || !user.totpSecret) {
    return { erreur: "La 2FA n'est pas activée" };
  }
  if (!verifierTotp(user.totpSecret, code)) {
    return { erreur: "Code incorrect" };
  }
  const { codes, haches } = genererCodesSecours();
  await getPrisma().user.update({
    where: { id: user.id },
    data: { codesSecours: { set: haches } },
  });
  await logAudit({ action: "securite.codes_regeneres", entiteType: "User", entiteId: user.id });
  return { codes };
}
