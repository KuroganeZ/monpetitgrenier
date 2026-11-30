// Le voile « anti-spoiler » d'une fiche (format v2 : `"spoiler": true`).
//
// Le détail d'une fiche de scénario ou de campagne est caché derrière un
// bouton explicite : on ne le découvre qu'en le demandant. L'essentiel,
// lui, reste toujours visible. Le choix ne vaut que pour la page : en
// revenant, la fiche est de nouveau voilée.

"use client";

import { useState } from "react";
import { EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";

export const SPOILER_BUTTON = "Révéler le détail (contenu de scénario / campagne)";

export function GuideSpoiler({ children }: { children: React.ReactNode }) {
  const [revealed, setRevealed] = useState(false);
  if (revealed) return <>{children}</>;
  return (
    <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-prune-400 bg-prune-50 p-4 dark:border-prune-700 dark:bg-prune-950/40">
      <p className="flex items-start gap-2 text-sm text-prune-950 dark:text-prune-100">
        <EyeOff className="mt-0.5 size-4 shrink-0" aria-hidden />
        Ce détail dévoile une partie du scénario ou de la campagne. Lis-le seulement si tu y es arrivé.
      </p>
      <Button type="button" variant="outline" onClick={() => setRevealed(true)}>
        {SPOILER_BUTTON}
      </Button>
    </div>
  );
}
