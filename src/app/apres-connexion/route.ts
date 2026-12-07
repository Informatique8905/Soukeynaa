import { NextResponse } from "next/server";
import { auth } from "@/auth";

// Aiguillage post-connexion quand aucun callbackUrl explicite n'est fourni :
// le staff (admin, vendeur) rejoint l'administration, le client son compte.
export async function GET(request: Request) {
  const session = await auth();
  const role = session?.user?.role;
  const cible = role === "admin" || role === "vendeur" ? "/admin" : "/compte";
  return NextResponse.redirect(new URL(cible, request.url));
}
