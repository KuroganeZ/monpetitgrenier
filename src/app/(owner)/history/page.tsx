// Page Historique — top jeux les plus joués + dernières parties.
// Source : le journal Play (soirées + parties du quotidien).

import Link from "next/link";
import { Calendar, History, Plus, Trophy } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { formatNightDate, formatPlayDate } from "@/lib/format-date";
import {
  getRecentPlaySessions,
  getTopPlayedGames,
} from "@/server/history";

const CONTEXT_LABELS: Record<string, string> = {
  SOLO: "Solo",
  MAISON: "À la maison",
  SOIREE: "Soirée",
  EXTERIEUR: "Ailleurs",
};

export default async function HistoryPage() {
  const [topGames, recentPlays] = await Promise.all([
    getTopPlayedGames(10),
    getRecentPlaySessions(20),
  ]);

  const isEmpty = topGames.length === 0 && recentPlays.length === 0;

  return (
    <div className="flex flex-col gap-8 py-4 lg:py-6">
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 text-title font-semibold tracking-tight">
          <History className="size-7 text-muted-foreground" />
          Historique
        </h1>
        <p className="text-muted-foreground">
          Tes parties passées et les jeux les plus sortis.
        </p>
      </header>

      {isEmpty ? (
        <EmptyState
          icon={History}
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
                    {g.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={g.thumbnailUrl ?? g.imageUrl}
                        alt=""
                        loading="lazy"
                        className="size-10 shrink-0 rounded-md object-cover"
                      />
                    ) : (
                      <div className="size-10 shrink-0 rounded-md bg-muted" />
                    )}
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

          {recentPlays.length > 0 ? (
            <section className="space-y-3">
              <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-muted-foreground">
                <Calendar className="size-4" />
                Dernières parties
              </h2>
              <ul className="space-y-2">
                {recentPlays.map((p) => (
                  <li key={p.playId}>
                    <Card className="py-3">
                      <CardContent className="flex items-center gap-3 px-4">
                        {p.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={p.thumbnailUrl ?? p.imageUrl}
                            alt=""
                            loading="lazy"
                            className="size-12 shrink-0 rounded-md object-cover"
                          />
                        ) : (
                          <div className="size-12 shrink-0 rounded-md bg-muted" />
                        )}
                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/library/${p.gameId}`}
                            className="block truncate font-medium hover:underline"
                          >
                            {p.gameName}
                          </Link>
                          {p.nightId ? (
                            <Link
                              href={`/nights/${p.nightId}`}
                              className="block truncate text-xs text-muted-foreground hover:text-foreground"
                            >
                              <span className="capitalize">
                                {formatNightDate(p.playedAt)}
                              </span>
                              {" · "}
                              {p.nightTitle}
                            </Link>
                          ) : (
                            <span className="block truncate text-xs text-muted-foreground">
                              <span className="capitalize">
                                {formatPlayDate(p.playedAt)}
                              </span>
                              {" · "}
                              {CONTEXT_LABELS[p.context]}
                            </span>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}

