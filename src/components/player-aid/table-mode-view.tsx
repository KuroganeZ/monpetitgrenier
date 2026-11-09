// Mode table : consultation ultra rapide pendant la partie. L'essentiel
// seulement — rappels "à ne pas oublier", ordre du tour, actions. FAQ et
// détails secondaires restent sur la fiche.
//
// Mêmes sections que la fiche. Au téléphone, une colonne et des ancres pour
// sauter d'une section à l'autre ; sur grand écran, tout est visible en
// colonnes, sans ancres.

import { AlertTriangle, ListOrdered, Shapes, Trophy, Zap } from "lucide-react";
import { hasScoringContent, type PlayerAid } from "@/lib/validation/player-aid";
import { cn } from "@/lib/utils";
import { TurnOrderSection } from "./turn-order-section";
import { ActionsSection } from "./actions-section";
import { IconsSection } from "./icons-section";
import { ScoringSection } from "./scoring-section";

export function TableModeView({ aid }: { aid: PlayerAid }) {
  const notes = aid.tableNotes ?? [];
  const hasScoring = hasScoringContent(aid.scoring);
  const sections = [
    {
      id: "t-turn",
      label: "Tour",
      icon: ListOrdered,
      show: aid.turnOrder.length > 0,
    },
    {
      id: "t-actions",
      label: "Actions",
      icon: Zap,
      show: aid.actions.length > 0,
    },
    {
      id: "t-icons",
      label: "Icônes",
      icon: Shapes,
      show: aid.icons.length > 0,
    },
    { id: "t-scoring", label: "Score", icon: Trophy, show: hasScoring },
  ].filter((s) => s.show);

  return (
    <div className="flex flex-col gap-5">
      {/* Rappels à ne pas oublier — en tête, bien visible */}
      {notes.length > 0 ? (
        <div className="rounded-lg border border-mustard-300 bg-mustard-50 p-3 dark:border-mustard-800 dark:bg-mustard-950">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-mustard-900 dark:text-mustard-200">
            <AlertTriangle className="size-4 shrink-0" aria-hidden />À ne pas
            oublier
          </p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-mustard-900 dark:text-mustard-100">
            {notes.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {/* Nav d'ancres sticky */}
      {sections.length > 1 ? (
        <nav className="sticky top-[calc(3rem+env(safe-area-inset-top))] z-10 -mx-1 flex gap-2 overflow-x-auto bg-ground px-1 py-1 [scrollbar-width:none] lg:hidden">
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

      <div
        className={cn(
          "flex flex-col gap-5 lg:block *:break-inside-avoid lg:*:mb-8",
          sections.length > 1 && "lg:columns-2 lg:gap-8",
          sections.length > 2 && "2xl:columns-3",
        )}
      >
        {aid.turnOrder.length > 0 ? (
          <div id="t-turn" className="scroll-mt-28 space-y-2">
            <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
              Ordre du tour
            </h2>
            <TurnOrderSection steps={aid.turnOrder} />
          </div>
        ) : null}

        {aid.actions.length > 0 ? (
          <div id="t-actions" className="scroll-mt-28 space-y-2">
            <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
              Actions
            </h2>
            <ActionsSection actions={aid.actions} />
          </div>
        ) : null}

        {aid.icons.length > 0 ? (
          <div id="t-icons" className="scroll-mt-28 space-y-2">
            <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
              Icônes
            </h2>
            <IconsSection icons={aid.icons} />
          </div>
        ) : null}

        {hasScoring && aid.scoring ? (
          <div id="t-scoring" className="scroll-mt-28 space-y-2">
            <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
              Score
            </h2>
            <ScoringSection scoring={aid.scoring} />
          </div>
        ) : null}
      </div>
    </div>
  );
}
