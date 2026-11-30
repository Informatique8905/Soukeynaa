import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// Double authentification (2FA) — TOTP selon RFC 6238 / HOTP selon RFC 4226,
// implémenté sur node:crypto : aucune dépendance externe, algorithme
// identique à celui de Google Authenticator / Authy / Microsoft Authenticator.

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const PERIODE = 30; // secondes par pas TOTP
const CHIFFRES = 6;

function base32Encode(buf: Buffer): string {
  let bits = 0;
  let valeur = 0;
  let sortie = "";
  for (const octet of buf) {
    valeur = (valeur << 8) | octet;
    bits += 8;
    while (bits >= 5) {
      sortie += BASE32[(valeur >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) sortie += BASE32[(valeur << (5 - bits)) & 31];
  return sortie;
}

function base32Decode(entree: string): Buffer {
  const propre = entree.toUpperCase().replace(/[^A-Z2-7]/g, "");
  const octets: number[] = [];
  let bits = 0;
  let valeur = 0;
  for (const c of propre) {
    valeur = (valeur << 5) | BASE32.indexOf(c);
    bits += 5;
    if (bits >= 8) {
      octets.push((valeur >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(octets);
}

/** HOTP : code à `chiffres` digits pour un compteur donné (RFC 4226). */
export function hotp(secretBase32: string, compteur: number, chiffres = CHIFFRES): string {
  const cle = base32Decode(secretBase32);
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(compteur));
  const hmac = createHmac("sha1", cle).update(buf).digest();
  const decalage = hmac[hmac.length - 1] & 0x0f;
  const code =
    (((hmac[decalage] & 0x7f) << 24) |
      (hmac[decalage + 1] << 16) |
      (hmac[decalage + 2] << 8) |
      hmac[decalage + 3]) %
    10 ** chiffres;
  return String(code).padStart(chiffres, "0");
}

/** Nouveau secret TOTP (base32, 160 bits — standard des applis d'auth). */
export function genererSecretTotp(): string {
  return base32Encode(randomBytes(20));
}

/** URI otpauth:// pour générer le QR code d'enrôlement. */
export function uriTotp(secret: string, compte: string): string {
  const params = new URLSearchParams({
    secret,
    issuer: "SOUKEYNA",
    algorithm: "SHA1",
    digits: String(CHIFFRES),
    period: String(PERIODE),
  });
  return `otpauth://totp/SOUKEYNA:${encodeURIComponent(compte)}?${params}`;
}

/**
 * Vérifie un code à 6 chiffres — fenêtre ±1 pas pour tolérer la dérive
 * d'horloge du téléphone (accepte le code précédent, courant et suivant).
 */
export function verifierTotp(secretBase32: string, code: string, instant = Date.now()): boolean {
  const propre = code.replace(/\D/g, "");
  if (propre.length !== CHIFFRES) return false;
  const pas = Math.floor(instant / 1000 / PERIODE);
  for (const delta of [-1, 0, 1]) {
    if (hotp(secretBase32, pas + delta) === propre) return true;
  }
  return false;
}

// ===== Codes de secours (usage unique, stockés hachés SHA-256) =====

const NB_CODES_SECOURS = 8;

/** Génère 8 codes « XXXX-XXXX » — retourne les codes clairs + leurs hachés. */
export function genererCodesSecours(): { codes: string[]; haches: string[] } {
  const codes = Array.from({ length: NB_CODES_SECOURS }, () => {
    const brut = randomBytes(4).toString("hex").toUpperCase();
    return `${brut.slice(0, 4)}-${brut.slice(4)}`;
  });
  return { codes, haches: codes.map(hacherCodeSecours) };
}

function hacherCodeSecours(code: string): string {
  const propre = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return createHash("sha256").update(propre).digest("hex");
}

/**
 * Cherche un code de secours dans la liste de hachés — retourne son index
 * (pour le consommer) ou -1. Comparaison à temps constant.
 */
export function indexCodeSecours(haches: string[], code: string): number {
  const cible = hacherCodeSecours(code);
  const cibleBuf = Buffer.from(cible, "utf8");
  for (let i = 0; i < haches.length; i++) {
    const h = Buffer.from(haches[i], "utf8");
    if (h.length === cibleBuf.length && timingSafeEqual(h, cibleBuf)) return i;
  }
  return -1;
}
