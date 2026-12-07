import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { getPrisma } from "@/lib/db";

// Aiguillage post-connexion quand aucun callbackUrl explicite n'est fourni :
// le staff (admin, vendeur) rejoint l'administration, le client son compte.
// Rôle lu en base plutôt que dans le JWT — une promotion prend effet dès la
// connexion suivante, sans attendre l'expiration du token.
export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.redirect(new URL("/connexion", request.url));
  }
  const user = await getPrisma().user.findUnique({
    where: { id: Number(session.user.id) },
    select: { role: true, actif: true },
  });
  const staff =
    !!user?.actif && (user.role === "admin" || user.role === "vendeur");
  return NextResponse.redirect(new URL(staff ? "/admin" : "/compte", request.url));
}
