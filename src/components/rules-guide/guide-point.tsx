// Un point à vérifier (règle ambiguë ou à confirmer dans le livret), en
// encadré pointillé. Dans une fiche ; ou une seule fois en tête d'une
// catégorie quand il concerne beaucoup de fiches (`shared`).

import { HelpCircle } from "lucide-react";
import type { RulesGuide } from "@/lib/validation/rules-guide";

type Point = RulesGuide["pointsAVerifier"][number];

export function GuidePointNote({ point, shared = false }: { point: Point; shared?: boolean }) {
  return (
    <div role="note" className="flex gap-2 rounded-lg border border-dashed border-mustard-400 p-3 text-sm">
      <HelpCircle className="mt-0.5 size-4 shrink-0 text-mustard-700" aria-hidden />
      <p>
        <strong>
          {shared ? "Point à vérifier, commun à ces fiches" : "Point à vérifier"} — {point.titre}.{" "}
        </strong>
        {point.texte}
        {point.impact ? <span className="mt-1 block text-muted-foreground">{point.impact}</span> : null}
      </p>
    </div>
  );
}
