import * as Sentry from "@sentry/nextjs";

// Point d'entrée d'instrumentation Next.js — charge la config Sentry
// adaptée au runtime (node ou edge) au démarrage du serveur.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("../sentry.server.config");
  }
  if (process.env.NEXT_RUNTIME === "edge") {
    await import("../sentry.edge.config");
  }
}

// Hook natif Next.js : capture les erreurs de requête serveur
// (route handlers, server actions, rendu RSC) vers Sentry.
export const onRequestError = Sentry.captureRequestError;
