// Filet de dernier recours : capture une erreur survenue dans le layout
// racine lui-même. Remplace TOUT le document (y compris <html>/<body>),
// donc ni le layout ni globals.css ne sont chargés → styles inline.
//
// Les erreurs des pages/segments sont elles capturées par les error.tsx
// de chaque segment ((owner)/error.tsx, n/[shareCode]/error.tsx).

"use client";

import { useEffect } from "react";
import { logger } from "@/lib/logger";
import { PWA_COLORS } from "@/lib/pwa-art";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logger.error("global-error", { err: error });
  }, [error]);

  return (
    <html lang="fr">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "system-ui, sans-serif",
          // Palette « Grenier éclairé » en clair (globals.css n'est pas
          // chargé ici).
          background: PWA_COLORS.paper,
          color: PWA_COLORS.text,
          padding: "1.5rem",
        }}
      >
        <div style={{ maxWidth: "28rem", textAlign: "center" }}>
          <p style={{ fontSize: "2.5rem", margin: 0 }}>🎲</p>
          <h1 style={{ fontSize: "1.25rem", fontWeight: 600, marginTop: "1rem" }}>
            Une erreur inattendue est survenue
          </h1>
          <p style={{ marginTop: "0.5rem", color: PWA_COLORS.muted, fontSize: "0.9rem" }}>
            Désolé, quelque chose a planté. Tu peux réessayer.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: "1.5rem",
              padding: "0.5rem 1rem",
              borderRadius: "0.5rem",
              border: "none",
              background: PWA_COLORS.vermillon,
              color: PWA_COLORS.card,
              fontWeight: 500,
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
