import { requireStaff } from "@/lib/admin";
import { getPrisma } from "@/lib/db";
import { EnTetePage, Panneau } from "@/components/admin/ui";
import { GestionTotp } from "./GestionTotp";

export default async function PageSecurite() {
  const { session } = await requireStaff();
  const user = await getPrisma().user.findUnique({
    where: { id: Number(session.user.id) },
    select: { totpActif: true, codesSecours: true },
  });

  return (
    <>
      <EnTetePage
        titre="Sécurité du compte"
        description="Double authentification (2FA) : en plus du mot de passe, un code à 6 chiffres généré par une application d'authentification est exigé à chaque connexion."
      />
      <Panneau
        titre="Double authentification (2FA)"
        description="Compatible Google Authenticator, Authy, Microsoft Authenticator…"
        className="mt-6"
      >
        <GestionTotp
          actif={user?.totpActif ?? false}
          nbCodes={user?.codesSecours.length ?? 0}
        />
      </Panneau>
    </>
  );
}
