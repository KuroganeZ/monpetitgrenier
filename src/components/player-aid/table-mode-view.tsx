// Mode table : les rappels à ne pas oublier, puis les fiches.

import { AlertTriangle } from "lucide-react";
import type { PlayerAid } from "@/lib/validation/player-aid";
import { AidDeck } from "./aid-deck";
import { buildAidCards } from "./aid-cards";

export function TableModeView({
  aid,
  stickyTop,
  rulebook,
}: {
  aid: PlayerAid;
  /** Le livret à ouvrir à côté des fiches. */
  rulebook?: { href: string; title: string };
  /** Décalage des pastilles, si une barre est déjà collée en haut. */
  stickyTop?: string;
}) {
  const notes = aid.tableNotes ?? [];

  return (
    <div className="flex flex-col gap-5">
      {/* Rappels à ne pas oublier — en tête, bien visible */}
      {notes.length > 0 ? (
        <div className="rounded-lg border border-mustard-300 bg-mustard-50 p-3 dark:border-mustard-300/35 dark:bg-mustard-300/15">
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

      <AidDeck
        cards={buildAidCards(aid)}
        stickyTop={stickyTop}
        rulebook={rulebook}
        sidePanel
      />
    </div>
  );
}
