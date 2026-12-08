import { auth } from "@/auth";
import { NextResponse } from "next/server";

// Protection des espaces réservés (CDC 14.3) — contrôle côté serveur
export default auth((req) => {
  const { pathname } = req.nextUrl;
  const session = req.auth;
  const role = session?.user?.role;

  if (pathname.startsWith("/admin")) {
    if (!session) {
      const url = new URL("/connexion", req.url);
      url.searchParams.set("callbackUrl", pathname);
      return NextResponse.redirect(url);
    }
    // Staff = admin OU vendeur (le layout admin revérifie rôle et flag
    // actif en base — le JWT n'est ici qu'un premier filtre).
    if (role !== "admin" && role !== "vendeur") {
      return NextResponse.redirect(new URL("/", req.url));
    }
  }

  if (pathname.startsWith("/compte") && !session) {
    const url = new URL("/connexion", req.url);
    url.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/admin/:path*", "/compte/:path*"],
};
