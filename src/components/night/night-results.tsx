// « Comment ça s'est passé » — le bilan d'une soirée terminée.
//
// Server Component, aucun JavaScript. Rendu côté INVITÉ en priorité :
// c'est lui qui n'avait rien. Il répond, vote, propose un jeu, apporte
// une bouteille — puis la soirée passe et sa page reste un mémorial des
// votes. Les données du résultat étaient déjà dans son payload.
//
// Ce qui n'est PAS montré ici, volontairement : la note sur 5 que le
// propriétaire met à la partie, et son commentaire. Ce sont ses notes à
// lui, écrites pour lui. Le gagnant et les scores, eux, appartiennent à
// la table.

import { Trophy } from "lucide-react";
import { PlayerAvatar } from "@/components/player/player-avatar";
import {
  nightResultSentence,
  playedGamesSentence,
  type NightPlayResult,
} from "@/lib/night-result";

export function NightResults({ results }: { results: NightPlayResult[] }) {
  const played = results.filter((r) => r.wasPlayed);
  if (played.length === 0) return null;

  const resume = playedGamesSentence(played.map((r) => r.gameName));

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
        Comment ça s&apos;est passé
      </h2>

      {resume ? (
        <p className="rounded-xl bg-mustard-100 px-4 py-3 text-center font-medium text-mustard-900 dark:bg-mustard-900/40 dark:text-mustard-100">
          {resume}
        </p>
      ) : null}

      <ul className="flex flex-col gap-3">
        {played.map((r) => {
          const phrase = nightResultSentence(r);
          // Le gagnant en tête, puis les autres du plus haut au plus bas.
          const classement = [...r.scores].sort((a, b) => {
            if (a.name === r.winnerName) return -1;
            if (b.name === r.winnerName) return 1;
            return b.score - a.score;
          });

          return (
            <li
              key={r.gameName}
              className="overflow-hidden rounded-xl bg-card shadow-xs"
            >
              <div className="flex items-center gap-2 border-b px-4 py-3">
                <Trophy className="size-4 shrink-0 text-mustard-600" aria-hidden />
                <div className="min-w-0">
                  <p className="truncate font-semibold">{r.gameName}</p>
                  {phrase ? (
                    <p className="text-sm text-muted-foreground">{phrase}</p>
                  ) : null}
                </div>
              </div>

              {classement.length > 0 ? (
                <ul className="divide-y">
                  {classement.map((s) => (
                    <li
                      key={s.name}
                      className="flex items-center gap-3 px-4 py-2"
                    >
                      <PlayerAvatar name={s.name} size={32} />
                      <span className="min-w-0 flex-1 truncate text-sm">
                        {s.name}
                      </span>
                      {s.name === r.winnerName ? (
                        <span className="rounded-full bg-mustard-100 px-2 py-0.5 text-xs font-medium text-mustard-900 dark:bg-mustard-900/40 dark:text-mustard-100">
                          Gagnant
                        </span>
                      ) : null}
                      <span className="text-sm font-semibold tabular-nums">
                        {s.score}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
