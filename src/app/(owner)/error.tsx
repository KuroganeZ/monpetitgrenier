// Frontière d'erreur des pages propriétaires. Rendu À L'INTÉRIEUR du
// layout (owner) : le header reste visible, seul le contenu est remplacé.

"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Mascot } from "@/components/shared/mascot";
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
    <div className="mx-auto my-6 flex max-w-lg flex-col items-center justify-center gap-4 rounded-3xl border bg-card px-5 py-10 text-center shadow-xs">
      <Mascot state="rassurer" size={104} plate />
      <div role="alert">
        <h1 className="font-serif text-3xl">
          Une erreur est survenue
        </h1>
        <p className="mt-2 text-muted-foreground">
          Impossible d&apos;afficher cette page. Réessaie dans un instant.
        </p>
      </div>
      <Button type="button" onClick={reset}>
        Réessayer
      </Button>
      <Link href="/" className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">Retour à la ludothèque</Link>
    </div>
  );
}
