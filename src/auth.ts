import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { getPrisma } from "@/lib/db";
import { autorise, ipClient } from "@/lib/ratelimit";
import { verifierTotp, indexCodeSecours } from "@/lib/totp";

const MAX_TENTATIVES = 5;
const BLOCAGE_MINUTES = 15;

// Codes d'erreur remontés au client (res.code côté signIn redirect:false)
// pour que la page de connexion affiche l'étape « code 2FA ».
class TotpRequis extends CredentialsSignin {
  code = "totp_requis";
}
class TotpInvalide extends CredentialsSignin {
  code = "totp_invalide";
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  // JWT court : un rôle rétrogradé cesse d'être valide au plus tard à
  // l'expiration du token (7 j au lieu des 30 j par défaut).
  session: { strategy: "jwt", maxAge: 7 * 24 * 60 * 60 },
  pages: { signIn: "/connexion" },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        motDePasse: { label: "Mot de passe", type: "password" },
        codeTotp: { label: "Code de vérification", type: "text" },
      },
      async authorize(credentials, request) {
        // Limitation par IP : 30 tentatives / 15 min — complète le blocage
        // par compte (anti-force-brute distribuée n'est que partiellement
        // couverte par le blocage seul).
        if (!autorise(`login:${ipClient(request)}`, 30, 15 * 60_000)) {
          return null;
        }

        const email = String(credentials?.email ?? "")
          .toLowerCase()
          .trim();
        const motDePasse = String(credentials?.motDePasse ?? "");
        if (!email || !motDePasse) return null;

        const prisma = getPrisma();
        // select explicite : les colonnes 2FA sont lues par une requête
        // séparée plus bas — le login reste fonctionnel tant que la
        // migration totp n'a pas encore été déployée sur la base (actif
        // est lu directement : migrate deploy s'exécute avant le code).
        const user = await prisma.user.findUnique({
          where: { email },
          select: {
            id: true,
            email: true,
            nom: true,
            role: true,
            motDePasseHash: true,
            actif: true,
            tentativesEchec: true,
            bloqueJusqua: true,
          },
        });
        // Compte désactivé (vendeur parti, etc.) — connexion refusée
        // même avec le bon mot de passe ; l'historique est conservé.
        if (!user || !user.actif) return null;

        const ok = await bcrypt.compare(motDePasse, user.motDePasseHash);
        if (!ok) {
          // Fenêtre de blocage active : échec rejeté sans incrémenter,
          // sinon chaque tentative prolongerait indéfiniment la sanction.
          if (user.bloqueJusqua && user.bloqueJusqua > new Date()) {
            return null;
          }
          // Incrément atomique : deux échecs concurrents comptent pour
          // deux — un lire-puis-écrire laisserait des tentatives passer
          // sous le compteur.
          await prisma.user.update({
            where: { id: user.id },
            data: {
              tentativesEchec: { increment: 1 },
              bloqueJusqua:
                user.tentativesEchec + 1 >= MAX_TENTATIVES
                  ? new Date(Date.now() + BLOCAGE_MINUTES * 60_000)
                  : null,
            },
          });
          return null;
        }

        // Le blocage rejette les MAUVAISES tentatives — pas le titulaire :
        // le bon mot de passe passe même pendant la fenêtre de blocage,
        // sinon n'importe qui peut verrouiller le compte d'un tiers en
        // boucle (déni de service ciblé, ex. sur le compte admin).
        if (user.tentativesEchec > 0 || user.bloqueJusqua) {
          await prisma.user.update({
            where: { id: user.id },
            data: { tentativesEchec: 0, bloqueJusqua: null },
          });
        }

        // Étape 2FA — exigée uniquement pour les comptes qui l'ont activée.
        // Requête séparée + catch : si la migration totp n'est pas encore
        // déployée, la 2FA reste inerte au lieu de casser la connexion.
        const infoTotp = await prisma.user
          .findUnique({
            where: { id: user.id },
            select: {
              totpActif: true,
              totpSecret: true,
              codesSecours: true,
            },
          })
          .catch(() => null);

        if (infoTotp?.totpActif && infoTotp.totpSecret) {
          const code = String(credentials?.codeTotp ?? "").trim();
          if (!code) throw new TotpRequis();
          if (!verifierTotp(infoTotp.totpSecret, code)) {
            // Repli : code de secours à usage unique (téléphone perdu).
            const idx = indexCodeSecours(infoTotp.codesSecours, code);
            if (idx === -1) throw new TotpInvalide();
            await prisma.user.update({
              where: { id: user.id },
              data: {
                codesSecours: {
                  set: infoTotp.codesSecours.filter((_, i) => i !== idx),
                },
              },
            });
          }
        }

        // Connexion d'un compte staff : tracée dans le journal (qui,
        // quand) — la boutique ne trace pas les connexions clients.
        if (user.role === "admin" || user.role === "vendeur") {
          await prisma.auditLog
            .create({
              data: {
                auteurId: user.id,
                auteurNom: user.nom,
                action: "utilisateur.connexion",
                entiteType: "User",
                entiteId: user.id,
              },
            })
            .catch(() => {}); // la journalisation ne bloque jamais la connexion
        }

        return {
          id: String(user.id),
          email: user.email,
          name: user.nom,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        // Horodatage de la connexion : l'accès staff exige une
        // authentification récente (requireStaff) même si le JWT n'a pas
        // encore atteint sa propre expiration.
        token.connexionLe = Date.now();
      }
      return token;
    },
    session({ session, token }) {
      if (token.id) session.user.id = token.id as string;
      if (token.role) session.user.role = token.role as "client" | "vendeur" | "admin";
      if (token.connexionLe) session.connexionLe = token.connexionLe as number;
      return session;
    },
  },
});
