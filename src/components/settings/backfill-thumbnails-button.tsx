// Backfill des vignettes BGG (jeux importés avant la colonne thumbnailUrl).
// Opération ponctuelle : bouton + résumé en toast.

"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { ImageDown } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

type Result =
  | { ok: true; updated: number; missing: number }
  | { ok: false; error: string };

export function BackfillThumbnailsButton({
  action,
}: {
  action: () => Promise<Result>;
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
      if (r.updated === 0 && r.missing === 0) {
        toast.info("Tous les jeux BGG ont déjà leur vignette.");
      } else {
        toast.success(
          `${r.updated} vignette${r.updated > 1 ? "s" : ""} récupérée${r.updated > 1 ? "s" : ""}` +
            (r.missing > 0 ? `, ${r.missing} sans vignette côté BGG.` : "."),
        );
      }
      router.refresh();
    });
  }

  return (
    <Button type="button" variant="outline" onClick={run} disabled={isPending}>
      <ImageDown />
      {isPending ? "Récupération…" : "Récupérer les vignettes manquantes"}
    </Button>
  );
}
