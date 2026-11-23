// « Mettre à jour depuis BGG » (Paramètres) : notes BGG de tous les jeux
// importés, vignettes manquantes, et tags des jeux qui n'en ont pas.
// Bouton + résumé en toast.

"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

type Result =
  | { ok: true; rated: number; thumbnails: number; tagged: number; missing: number }
  | { ok: false; error: string };

export function BggRefreshButton({
  action,
  disabled = false,
}: {
  action: () => Promise<Result>;
  /** Sans token BGG, le bouton ne peut rien faire : on le grise. */
  disabled?: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function run() {
    startTransition(async () => {
      const r = await action();
      if (!r.ok) {
        toast.error(r.error);
        return;
      }
      const parts = [
        `${r.rated} note${r.rated > 1 ? "s" : ""} BGG à jour`,
        r.thumbnails > 0
          ? `${r.thumbnails} vignette${r.thumbnails > 1 ? "s" : ""} récupérée${r.thumbnails > 1 ? "s" : ""}`
          : null,
        r.tagged > 0 ? `${r.tagged} jeu${r.tagged > 1 ? "x" : ""} tagué${r.tagged > 1 ? "s" : ""}` : null,
        r.missing > 0
          ? `${r.missing} jeu${r.missing > 1 ? "x" : ""} introuvable${r.missing > 1 ? "s" : ""} sur BGG`
          : null,
      ].filter(Boolean);
      toast.success(`${parts.join(", ")}.`);
      router.refresh();
    });
  }

  return (
    <Button type="button" variant="outline" onClick={run} disabled={disabled || isPending}>
      <RefreshCw className={isPending ? "animate-spin" : undefined} />
      {isPending ? "Mise à jour…" : "Mettre à jour depuis BGG"}
    </Button>
  );
}
