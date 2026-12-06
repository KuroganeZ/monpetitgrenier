// Page Historique — top jeux les plus joués + le journal des parties, en
// mur de couvertures, mois par mois.
// Source : le journal Play (soirées + parties du quotidien).

import Link from "next/link";
import { Calendar, History, Plus, Trophy } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { EmptyState } from "@/components/shared/empty-state";
import { formatNightDate, formatPlayDate } from "@/lib/format-date";
import { dayOfMonth, groupPlaysByMonth } from "@/lib/play-journal";
import { cn } from "@/lib/utils";
import { getRecentPlaySessions, getTopPlayedGames } from "@/server/history";
import type { Metadata } from "next";
import { pageTitle } from "@/lib/page-title";

export const metadata: Metadata = { title: pageTitle("Historique") };

/** Les dernières parties du journal : quelques mois de soirées. */
const JOURNAL_PLAYS = 120;

const CONTEXT_LABELS: Record<string, string> = {
  SOLO: "Solo",
  MAISON: "À la maison",
  SOIREE: "Soirée",
  EXTERIEUR: "Ailleurs",
};

export default async function HistoryPage() {
  const [topGames, recentPlays] = await Promise.all([
    getTopPlayedGames(10),
    getRecentPlaySessions(JOURNAL_PLAYS),
  ]);
  const months = groupPlaysByMonth(recentPlays);

  const isEmpty = topGames.length === 0 && recentPlays.length === 0;

  return (
    <div className="flex flex-col gap-8 py-4 lg:py-6">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 text-title">
          <History className="size-7 text-muted-foreground" />
          Historique
        </h1>
        <p className="text-muted-foreground">
          Les jeux les plus sortis, et ton journal de parties, mois par mois.
        </p>
      </header>

      {isEmpty ? (
        <EmptyState
          icon={History}
          mascot="dodo"
          title="Aucune partie enregistrée"
          // L'historique lit tout le journal (soirées ET parties du
          // quotidien) : l'ancien texte ne parlait que des soirées.
          description="Chaque partie enregistrée — en soirée ou un mardi soir — apparaîtra ici."
          action={
            <Link href="/parties/nouvelle" className={buttonVariants()}>
              <Plus />
              Enregistrer une partie
            </Link>
          }
        />
      ) : (
        <>
          {topGames.length > 0 ? (
            <section className="space-y-3">
              <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-muted-foreground">
                <Trophy className="size-4" />
                Top jeux joués
              </h2>
              <ol className="divide-y rounded-lg bg-card shadow-xs">
                {topGames.map((g, i) => (
                  <li
                    key={g.gameId}
                    className="flex items-center gap-3 px-4 py-3"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-medium text-muted-foreground">
                      {i + 1}
                    </span>
                    {/* Même boîte que dans le journal : l'image, sinon la
                        lettre du jeu (un carré vide ne disait rien). */}
                    <span className="relative size-10 shrink-0 overflow-hidden rounded-md bg-muted ring-1 ring-foreground/10">
                      {(g.imageUrl ?? g.thumbnailUrl) ? (
                        <GameImage
                          imageUrl={g.imageUrl}
                          thumbnailUrl={g.thumbnailUrl}
                          sizes="40px"
                        />
                      ) : (
                        <GamePlaceholder
                          name={g.gameName}
                          size="sm"
                          className="size-full"
                        />
                      )}
                    </span>
                    <Link
                      href={`/library/${g.gameId}`}
                      className="flex-1 truncate font-medium hover:underline"
                    >
                      {g.gameName}
                    </Link>
                    <Badge variant="secondary" className="font-normal">
                      {g.playCount} fois
                    </Badge>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          {months.length > 0 ? (
            <section className="space-y-5">
              <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-muted-foreground">
                <Calendar className="size-4" />
                Le journal
              </h2>
              {months.map((month) => (
                <div key={month.key} className="space-y-2.5">
                  <h3 className="flex items-baseline gap-2 font-heading text-lg font-bold">
                    {month.label}
                    <span className="font-sans text-xs font-normal text-muted-foreground tabular-nums">
                      {month.plays.length} partie
                      {month.plays.length > 1 ? "s" : ""}
                    </span>
                  </h3>
                  <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8">
                    {month.plays.map((p) => {
                      const when = p.nightTitle
                        ? `${formatNightDate(p.playedAt)}, ${p.nightTitle}`
                        : `${formatPlayDate(p.playedAt)}, ${CONTEXT_LABELS[p.context]}`;
                      return (
                        <li key={p.playId}>
                          <Link
                            href={
                              p.nightId
                                ? `/nights/${p.nightId}`
                                : // Hors soirée : la partie (joueurs, scores) est dans l'onglet
                                  // « Nos parties » de la fiche.
                                  `/library/${p.gameId}?onglet=parties`
                            }
                            title={`${p.gameName} · ${when}`}
                            className="relative block aspect-square overflow-hidden rounded-md bg-muted shadow-box ring-1 ring-foreground/10 transition motion-safe:active:scale-95 md:hover:ring-2 md:hover:ring-mustard-500"
                          >
                            {/* Le nom lu : en texte (pas en aria-label), la
                                vignette et le jour n'étant que décoratifs. */}
                            <span className="sr-only">{`${p.gameName}, ${when}`}</span>
                            {(p.imageUrl ?? p.thumbnailUrl) ? (
                              <GameImage
                                imageUrl={p.imageUrl}
                                thumbnailUrl={p.thumbnailUrl}
                                sizes="(min-width: 1024px) 120px, 25vw"
                              />
                            ) : (
                              <GamePlaceholder
                                name={p.gameName}
                                size="sm"
                                className="size-full"
                              />
                            )}
                            {/* Le jour du mois, comme sur un calendrier ;
                                le jeton moutarde dit « en soirée ». */}
                            <span
                              aria-hidden
                              className={cn(
                                "absolute bottom-1 left-1 min-w-5 rounded px-1 text-center text-[11px] font-semibold tabular-nums",
                                p.nightId
                                  ? "bg-mustard-300 text-ink"
                                  : "bg-background/90 text-foreground",
                              )}
                            >
                              {dayOfMonth(p.playedAt)}
                            </span>
                          </Link>
                          {/* Le nom sous la boîte : pas de survol au
                              téléphone, et une couverture ne se reconnaît
                              pas toujours en miniature. */}
                          <p
                            aria-hidden
                            className="mt-1 truncate text-[11px] leading-tight text-muted-foreground"
                          >
                            {p.gameName}
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
              <p className="text-xs text-muted-foreground">
                <span className="mr-1 inline-block size-2.5 rounded-sm bg-mustard-300 align-middle" />
                Jour sur fond moutarde : partie jouée en soirée.
              </p>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
