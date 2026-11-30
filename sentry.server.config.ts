import * as Sentry from "@sentry/nextjs";

// Monitoring des erreurs serveur — actif seulement si SENTRY_DSN est défini
// (sans DSN le SDK reste inerte : rien n'est envoyé, aucun coût).
Sentry.init({
  dsn: process.env.SENTRY_DSN,
  enabled: Boolean(process.env.SENTRY_DSN),
  environment: process.env.NODE_ENV,
  // Échantillonnage de traces réduit : capture des erreurs à 100 %,
  // métriques de perf à 10 % pour rester dans le quota gratuit.
  tracesSampleRate: 0.1,
});
