// Frontière d'erreur des pages propriétaires. Rendu À L'INTÉRIEUR du
// layout (owner) : le header reste visible, seul le contenu est remplacé.

"use client";

import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { logger } from "@/lib/logger";

export default function OwnerError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    logger.error("owner-error", { err: error });
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
      <AlertTriangle className="size-12 text-mustard-600" />
      <div>
        <h1 className="text-xl font-semibold tracking-tight">
          Une erreur est survenue
        </h1>
        <p className="mt-2 text-muted-foreground">
          Impossible d&apos;afficher cette page. Réessaie dans un instant.
        </p>
      </div>
      <Button type="button" onClick={reset}>
        Réessayer
      </Button>
    </div>
  );
}
