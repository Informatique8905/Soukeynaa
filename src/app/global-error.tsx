"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

// Filet de dernier recours : toute erreur qui remonte jusqu'ici casse le
// layout racine — on reporte à Sentry puis on propose de recharger.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="fr">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          background: "#faf7f2",
          fontFamily: "system-ui, sans-serif",
          color: "#1a1512",
        }}
      >
        <div style={{ textAlign: "center", padding: "2rem" }}>
          <h1 style={{ fontSize: "1.25rem", fontWeight: 700 }}>
            Une erreur est survenue
          </h1>
          <p style={{ marginTop: "0.5rem", color: "#6b625a" }}>
            Le problème a été signalé automatiquement.
          </p>
          <button
            onClick={reset}
            style={{
              marginTop: "1.5rem",
              padding: "0.75rem 1.5rem",
              borderRadius: "999px",
              border: "none",
              background: "#3d5a3e",
              color: "#fff",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Réessayer
          </button>
        </div>
      </body>
    </html>
  );
}
