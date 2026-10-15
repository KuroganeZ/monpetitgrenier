// Frontière d'erreur de l'espace invité. Rendu dans le layout invité
// (header minimal conservé).

"use client";

import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { logger } from "@/lib/logger";

export default function GuestError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logger.error("guest-error", { err: error });
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center gap-4 py-16 text-center">
      <AlertTriangle className="size-12 text-mustard-600" />
      <div>
        <h1 className="text-xl font-semibold tracking-tight">
          Oups, ça n&apos;a pas chargé
        </h1>
        <p className="mt-2 text-muted-foreground">
          Réessaie, ou redemande le lien à l&apos;organisateur si le problème
          persiste.
        </p>
      </div>
      <Button type="button" onClick={reset}>
        Réessayer
      </Button>
    </div>
  );
}
