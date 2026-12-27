"use client";

import type { ScoreDirection } from "@prisma/client";
import { scoreRanking, type RankingEntry } from "./score-ranking";

/** Résumé réservé à la colonne latérale ; les lignes de saisie portent
 * déjà leurs rangs sur téléphone. Aucune réorganisation sous le doigt. */
export function ScoreRankingPanel({ entries, direction, coopWon, always = false, provisional = true }: {
  entries: readonly RankingEntry[];
  direction: ScoreDirection;
  coopWon?: boolean;
  always?: boolean;
  provisional?: boolean;
}) {
  const ranks = scoreRanking(entries, direction);
  const leaders = ranks.filter(r => r.rank === 1);
  const label = direction === "COOP"
    ? coopWon ? "Vous avez battu le jeu" : "Résultat commun aux joueurs"
    : leaders.length > 1
      ? `${leaders.map(p => p.name.trim()).join(" · ")} à égalité · ${leaders[0].score} pts`
      : leaders.length === 1
        ? `${leaders[0].name.trim()} en tête · ${leaders[0].score} pts`
        : "Scores à renseigner";
  return (
    <section aria-label={provisional ? "Classement provisoire" : "Vérifier le résultat"} className={`${always ? "" : "hidden xl:block"} min-w-0 space-y-3 rounded-xl border bg-secondary p-4`}>
      <h2 className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">{provisional ? "Classement provisoire" : "Résultat à enregistrer"}</h2>
      <p className="font-heading text-lg font-bold break-words">{label}</p>
      {ranks.length > 0 && (
        <ol className="divide-y border-y" aria-label="Rangs">
          {ranks.map(p => (
            <li key={p.playerId} className="flex min-w-0 items-center gap-2 py-2.5 text-sm">
              <span className="w-6 shrink-0 font-semibold tabular-nums">{p.rank}.</span>
              <span className="min-w-0 flex-1 font-semibold break-words">{p.name}</span>
              <span className="shrink-0 font-bold tabular-nums">{p.score}</span>
            </li>
          ))}
        </ol>
      )}
      {direction !== "COOP" && ranks.length > 0 && <p className="text-xs text-muted-foreground">Les égalités partagent le même rang.</p>}
    </section>
  );
}
