// Mode table : consultation ultra rapide pendant la partie. L'essentiel
// seulement — rappels "à ne pas oublier", ordre du tour, actions. FAQ et
// détails secondaires restent sur la fiche.
//
// ponytail: réutilise TurnOrderSection/ActionsSection (mêmes composants que
// la fiche). Layout plein écran chrome-less dédié = V2 ; ici on reste dans
// le layout owner, contenu compacté et lisible à distance de table.

import { AlertTriangle, ListOrdered, Shapes, Trophy, Zap } from "lucide-react";
import type { PlayerAid } from "@/lib/validation/player-aid";
import { TurnOrderSection } from "./turn-order-section";
import { ActionsSection } from "./actions-section";
import { IconsSection } from "./icons-section";
import { ScoringSection } from "./scoring-section";

export function TableModeView({ aid }: { aid: PlayerAid }) {
  const notes = aid.tableNotes ?? [];
  const hasScoring = Boolean(
    aid.scoring &&
      (aid.scoring.endConditions.length > 0 ||
        aid.scoring.main.trim() !== "" ||
        (aid.scoring.bonuses?.length ?? 0) > 0 ||
        aid.scoring.tiebreak),
  );
  const sections = [
    { id: "t-turn", label: "Tour", icon: ListOrdered, show: aid.turnOrder.length > 0 },
    { id: "t-actions", label: "Actions", icon: Zap, show: aid.actions.length > 0 },
    { id: "t-icons", label: "Icônes", icon: Shapes, show: aid.icons.length > 0 },
    { id: "t-scoring", label: "Score", icon: Trophy, show: hasScoring },
  ].filter((s) => s.show);

  return (
    <div className="flex flex-col gap-5">
      {/* Rappels à ne pas oublier — en tête, bien visible */}
      {notes.length > 0 ? (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-amber-900 dark:text-amber-200">
            <AlertTriangle className="size-4 shrink-0" aria-hidden />À ne pas
            oublier
          </p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-amber-900 dark:text-amber-100">
            {notes.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Nav d'ancres sticky */}
      {sections.length > 1 ? (
        <nav className="sticky top-0 z-10 -mx-1 flex gap-2 overflow-x-auto bg-background/80 px-1 py-1 backdrop-blur">
          {sections.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1 text-sm font-medium transition hover:bg-muted"
            >
              <s.icon className="size-3.5" aria-hidden />
              {s.label}
            </a>
          ))}
        </nav>
      ) : null}

      {aid.turnOrder.length > 0 ? (
        <div id="t-turn" className="scroll-mt-14 space-y-2">
          <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
            Ordre du tour
          </h2>
          <TurnOrderSection steps={aid.turnOrder} />
        </div>
      ) : null}

      {aid.actions.length > 0 ? (
        <div id="t-actions" className="scroll-mt-14 space-y-2">
          <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
            Actions
          </h2>
          <ActionsSection actions={aid.actions} />
        </div>
      ) : null}

      {aid.icons.length > 0 ? (
        <div id="t-icons" className="scroll-mt-14 space-y-2">
          <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
            Icônes
          </h2>
          <IconsSection icons={aid.icons} />
        </div>
      ) : null}

      {hasScoring && aid.scoring ? (
        <div id="t-scoring" className="scroll-mt-14 space-y-2">
          <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
            Score
          </h2>
          <ScoringSection scoring={aid.scoring} />
        </div>
      ) : null}
    </div>
  );
}
