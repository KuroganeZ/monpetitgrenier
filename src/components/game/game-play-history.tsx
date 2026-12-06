// Section "Historique des parties" sur la fiche jeu (server component).
//
// Journal unifié construit sur Play (source de vérité) :
//   - Bandeau de stats : total joué + moyenne des notes + dernière partie.
//   - Bouton « J'y ai joué » pour logger une partie hors soirée.
//   - Liste chronologique inverse mêlant parties de soirée et parties hors
//     soirée, avec le même détail : gagnant et scores (la feuille de score
//     de la soirée, ou celle de la partie notée à part). Les soirées y
//     ajoutent leur note et leur commentaire.
//
// Les parties de soirée restent en lecture seule ici (elles se gèrent
// depuis la soirée) ; seules les parties hors soirée ont une corbeille.

import Link from "next/link";
import {
  Calendar,
  Dice5,
  History,
  House,
  MapPin,
  RotateCcw,
  Sparkles,
  Star,
  Trophy,
  User,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  DeletePlayButton,
  LogPlayButton,
  PlayedBeforeButton,
  type DeletePlayAction,
  type LogPlayAction,
} from "@/components/game/game-play-controls";
import { formatNightDate, formatPlayDate, formatRelativeTime } from "@/lib/format-date";
import { cn } from "@/lib/utils";
import type { GamePlaySession, GamePlayStats } from "@/server/games";
import type { PlayEntry } from "@/server/plays";

type Props = {
  gameId: string;
  stats: GamePlayStats;
  history: GamePlaySession[];
  plays: PlayEntry[];
  /** Marqué « j'y ai déjà joué » sans date (Game.playedBefore). */
  playedBefore: boolean;
  logPlayAction: LogPlayAction;
  deletePlayAction: DeletePlayAction;
};

const CONTEXT_META: Record<
  PlayEntry["context"],
  { label: string; icon: React.ComponentType<{ className?: string }> }
> = {
  SOLO: { label: "Solo", icon: User },
  MAISON: { label: "À la maison", icon: House },
  SOIREE: { label: "Soirée", icon: Users },
  EXTERIEUR: { label: "Ailleurs", icon: MapPin },
};

export function GamePlayHistory({
  gameId,
  stats,
  history,
  plays,
  playedBefore,
  logPlayAction,
  deletePlayAction,
}: Props) {
  // Enrichissement des lignes de soirée : une partie Play rattachée à une
  // soirée retrouve son détail (gagnant, note, scores) par nightId.
  // Un jeu n'apparaît qu'une fois par soirée (@@unique[nightId, gameId]).
  const sessionByNight = new Map(history.map((h) => [h.nightId, h]));

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-muted-foreground">
          <History className="size-4" />
          Historique des parties
        </h2>
        <div className="flex flex-wrap justify-end gap-2">
          {plays.length > 0 ? (
            // La page de partie reprend d'elle-même les joueurs de la
            // dernière fois : la revanche n'a besoin de rien de plus.
            <Link
              href={`/parties/en-cours?jeu=${gameId}`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <RotateCcw />
              Revanche
            </Link>
          ) : null}
          <LogPlayButton gameId={gameId} action={logPlayAction} />
        </div>
      </div>

      {/* Bandeau stats — affiché dès qu'il y a au moins une partie. */}
      {stats.totalPlayed > 0 ? (
        <div className="grid grid-cols-3 gap-3 rounded-xl bg-card shadow-xs p-4">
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
                  <Star className="size-5 fill-mustard-500 text-mustard-500" />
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
      ) : null}

      {plays.length > 0 ? (
        <ul className="divide-y rounded-xl bg-card shadow-xs">
          {plays.map((p) => {
            const session = p.nightId ? sessionByNight.get(p.nightId) : null;
            const meta = CONTEXT_META[p.context];
            const Icon = meta.icon;
            const result = playResult(p, session);
            return (
              <li key={p.id} className="space-y-2 px-4 py-3">
                {/* Ligne 1 : date + contexte (lien soirée si applicable) */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                    {p.nightId ? (
                      <Link
                        href={`/nights/${p.nightId}`}
                        className="inline-flex items-center gap-1.5 font-medium hover:text-mustard-700 hover:underline dark:hover:text-mustard-400"
                      >
                        <Calendar className="size-3.5 text-muted-foreground" />
                        <span>
                          {formatNightDate(p.playedAt)}
                        </span>
                        {p.nightTitle ? (
                          <>
                            <span className="text-muted-foreground">·</span>
                            <span className="text-muted-foreground">
                              {p.nightTitle}
                            </span>
                          </>
                        ) : null}
                      </Link>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <Icon className="size-3.5 text-muted-foreground" />
                        <span>
                          {formatPlayDate(p.playedAt)}
                        </span>
                      </span>
                    )}
                    <Badge variant="secondary" className="gap-1 font-normal">
                      <Icon className="size-3" />
                      {meta.label}
                    </Badge>
                    {p.playersCount != null ? (
                      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <Dice5 className="size-3" />
                        {p.playersCount} joueur{p.playersCount > 1 ? "s" : ""}
                      </span>
                    ) : null}
                  </div>

                  <div className="flex items-center gap-2">
                    {session?.rating != null ? (
                      <span
                        className="inline-flex items-center gap-0.5 text-mustard-600"
                        aria-label={`Note ${session.rating} sur 5`}
                      >
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={cn(
                              "size-3.5",
                              i < session.rating!
                                ? "fill-mustard-500 text-mustard-500"
                                : "text-muted-foreground/30",
                            )}
                          />
                        ))}
                      </span>
                    ) : null}
                    {/* Seules les parties hors soirée se suppriment ici. */}
                    {p.nightId == null ? (
                      <DeletePlayButton
                        playId={p.id}
                        gameId={gameId}
                        action={deletePlayAction}
                      />
                    ) : null}
                  </div>
                </div>

                {/* Ligne 2 : gagnant + scores, en soirée comme à la maison */}
                {result.winners.length > 0 || result.lines.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    {result.winners.map((name) => (
                      <Badge
                        key={`w-${name}`}
                        variant="secondary"
                        className="gap-1 bg-mustard-50 font-normal text-mustard-700 dark:bg-mustard-300/15 dark:text-mustard-300"
                      >
                        <Trophy className="size-3" />
                        {name}
                      </Badge>
                    ))}
                    {result.lines.map((s) => (
                      <Badge
                        key={s.key}
                        variant="secondary"
                        className={cn(
                          "gap-1 font-normal",
                          s.won &&
                            "bg-mustard-50 text-mustard-700 dark:bg-mustard-300/15 dark:text-mustard-300",
                        )}
                      >
                        {s.name}
                        {s.score != null ? (
                          <span className="font-semibold">{s.score}</span>
                        ) : null}
                      </Badge>
                    ))}
                  </div>
                ) : null}

                {/* Commentaire libre de la partie de soirée, si présent */}
                {session?.playNote ? (
                  <p className="inline-flex items-start gap-1.5 text-xs italic text-muted-foreground">
                    <Sparkles className="mt-0.5 size-3 shrink-0 text-mustard-600" />
                    {session.playNote}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : playedBefore ? (
        // Déjà joué, mais avant le journal : pas de date, pas de partie
        // comptée. Le retour en arrière reste à portée.
        <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed bg-muted/30 p-4 text-center text-sm text-muted-foreground">
          <p>
            <span className="font-medium text-foreground">Déjà joué</span>,
            avant de tenir le journal. La prochaine partie enregistrée
            datera la dernière sortie.
          </p>
          <PlayedBeforeButton gameId={gameId} playedBefore />
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed bg-muted/30 p-4 text-center text-sm text-muted-foreground">
          <p className="italic">
            Aucune partie enregistrée. Clique sur «&nbsp;J&apos;y ai joué&nbsp;»
            après une partie pour nourrir tes stats.
          </p>
          {/* Un vieux jeu dont on ne retrouve pas la date : on dit juste
              qu'il est déjà sorti de sa boîte. */}
          <PlayedBeforeButton gameId={gameId} playedBefore={false} />
        </div>
      )}
    </section>
  );
}

type ResultLine = { key: string; name: string; score: number | null; won: boolean };

/**
 * Gagnants et feuille de score d'une partie. Une partie de soirée se lit
 * dans sa session (NightGame) ; une partie notée hors soirée, dans ses
 * PlayScore. Les deux s'affichent de la même façon.
 *
 * Dans `lines`, un joueur sans score n'apparaît que s'il n'a pas gagné :
 * en coopératif, les gagnants ont déjà leur trophée, inutile de les
 * répéter.
 */
function playResult(
  play: PlayEntry,
  session: GamePlaySession | null | undefined,
): { winners: string[]; lines: ResultLine[] } {
  if (session) {
    return {
      winners: session.winner ? [session.winner.name] : [],
      lines: session.playerScores.map((s) => ({
        key: s.participantId,
        name: s.participantName,
        score: s.score,
        won: session.winner?.id === s.participantId,
      })),
    };
  }
  return {
    winners: play.scores.filter((s) => s.won).map((s) => s.name),
    lines: play.scores
      .filter((s) => s.score != null || !s.won)
      .map((s) => ({ key: s.playerId, name: s.name, score: s.score, won: s.won })),
  };
}
