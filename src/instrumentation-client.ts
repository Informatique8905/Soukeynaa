import * as Sentry from "@sentry/nextjs";

// Init client (navigateur) — NEXT_PUBLIC_SENTRY_DSN requis pour être
// injecté dans le bundle ; inerte si la variable est absente.
Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  enabled: Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN),
  environment: process.env.NODE_ENV,
  tracesSampleRate: 0.1,
});
