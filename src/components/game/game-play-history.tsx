// Section "Historique des parties" sur la fiche jeu.
//
// Affichée en bas de GameDetailView. Comporte :
//   - Un bandeau de stats : nombre total joué + moyenne des notes +
//     date de la dernière partie
//   - Une liste chronologique inverse (plus récent d'abord) des parties
//     avec date, soirée, gagnant, note, scores des joueurs, commentaire
//
// Si le jeu n'a jamais été joué (totalPlayed=0), on cache la section
// pour ne pas polluer la fiche. Les jeux en wishlist par exemple n'ont
// jamais d'historique.

import Link from "next/link";
import { Calendar, History, Sparkles, Star, Trophy } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatNightDate, formatRelativeTime } from "@/lib/format-date";
import { cn } from "@/lib/utils";
import type { GamePlaySession, GamePlayStats } from "@/server/games";

type Props = {
  stats: GamePlayStats;
  history: GamePlaySession[];
};

export function GamePlayHistory({ stats, history }: Props) {
  if (stats.totalPlayed === 0) return null;

  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-muted-foreground">
        <History className="size-4" />
        Historique des parties
      </h2>

      {/* Bandeau stats résumées. Toujours affiché si totalPlayed > 0. */}
      <div className="grid grid-cols-3 gap-3 rounded-xl border bg-card p-4">
        <div className="text-center">
          <p className="text-2xl font-semibold">{stats.totalPlayed}</p>
          <p className="text-xs text-muted-foreground">
            Partie{stats.totalPlayed > 1 ? "s" : ""}
          </p>
        </div>
        <div className="text-center">
          {stats.averageRating != null ? (
            <>
              <p className="flex items-center justify-center gap-1 text-2xl font-semibold">
                <Star className="size-5 fill-amber-500 text-amber-500" />
                {stats.averageRating.toFixed(1)}
              </p>
              <p className="text-xs text-muted-foreground">
                Moyenne ({stats.ratedCount} note{stats.ratedCount > 1 ? "s" : ""})
              </p>
            </>
          ) : (
            <>
              <p className="text-2xl font-semibold text-muted-foreground">—</p>
              <p className="text-xs text-muted-foreground">
                Aucune note encore
              </p>
            </>
          )}
        </div>
        <div className="text-center">
          {stats.lastPlayedAt ? (
            <>
              <p className="text-sm font-medium leading-tight">
                {formatRelativeTime(stats.lastPlayedAt)}
              </p>
              <p className="text-xs text-muted-foreground">Dernière partie</p>
            </>
          ) : (
            <>
              <p className="text-sm font-medium text-muted-foreground">—</p>
              <p className="text-xs text-muted-foreground">Dernière partie</p>
            </>
          )}
        </div>
      </div>

      {/* Liste des parties (la plus récente d'abord). On la cap à 10
          côté serveur — si l'utilisateur veut tout voir, on ajoutera
          plus tard une pagination. */}
      {history.length > 0 ? (
        <ul className="divide-y rounded-xl border bg-card">
          {history.map((h) => (
            <li key={h.nightGameId} className="space-y-2 px-4 py-3">
              {/* Ligne 1 : date + lien vers la soirée */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Link
                  href={`/nights/${h.nightId}`}
                  className="inline-flex items-center gap-1.5 text-sm font-medium hover:text-amber-700 hover:underline dark:hover:text-amber-400"
                >
                  <Calendar className="size-3.5 text-muted-foreground" />
                  <span className="capitalize">{formatNightDate(h.nightDate)}</span>
                  <span className="text-muted-foreground">·</span>
                  <span className="text-muted-foreground">{h.nightTitle}</span>
                </Link>
                {h.rating != null ? (
                  <span
                    className="inline-flex items-center gap-0.5 text-amber-600"
                    aria-label={`Note ${h.rating} sur 5`}
                  >
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={cn(
                          "size-3.5",
                          i < h.rating!
                            ? "fill-amber-500 text-amber-500"
                            : "text-muted-foreground/30",
                        )}
                      />
                    ))}
                  </span>
                ) : null}
              </div>

              {/* Ligne 2 : gagnant + scores des joueurs (chips). Cachée
                  si rien à afficher. */}
              {h.winner || h.playerScores.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  {h.winner ? (
                    <Badge
                      variant="secondary"
                      className="gap-1 bg-amber-50 font-normal text-amber-700 dark:bg-amber-950 dark:text-amber-300"
                    >
                      <Trophy className="size-3" />
                      {h.winner.name}
                    </Badge>
                  ) : null}
                  {h.playerScores.map((s) => {
                    const isWinner = h.winner?.id === s.participantId;
                    return (
                      <Badge
                        key={s.participantId}
                        variant="secondary"
                        className={cn(
                          "gap-1 font-normal",
                          isWinner &&
                            "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
                        )}
                      >
                        {s.participantName}
                        <span className="font-semibold">{s.score}</span>
                      </Badge>
                    );
                  })}
                </div>
              ) : null}

              {/* Commentaire libre, si présent */}
              {h.playNote ? (
                <p className="inline-flex items-start gap-1.5 text-xs italic text-muted-foreground">
                  <Sparkles className="mt-0.5 size-3 shrink-0 text-amber-600" />
                  {h.playNote}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
