import Link from "next/link";
import { Crown, Users, Gamepad2 } from "lucide-react";
import { PlayerAvatar } from "@/components/player/player-avatar";
import { EmptyState } from "@/components/shared/empty-state";
import { BoxThumb } from "@/components/lists/box-thumb";
import { buttonVariants } from "@/components/ui/button";
import { JournalHeading, JournalNav } from "@/components/journal/journal-chrome";
import {
  rankingGames, getMostPlayedGames, getMostPresentGuests, getMostWinningGuests,
  nightDateFilter, type LeaderboardPeriod, type WinnerLeaderboardEntry,
} from "@/server/leaderboard";
import { competitionRanks, podiumGroups } from "@/lib/ranking-presentation";
import { formatFullDate } from "@/lib/format-date";
import { cn } from "@/lib/utils";
import type { Metadata } from "next";
import { pageTitle } from "@/lib/page-title";

export const metadata: Metadata = { title: pageTitle("Classements") };
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
type Winner = WinnerLeaderboardEntry & { playerId: string };

const periods = { all: "Tout temps", year: "Cette année", "3months": "3 derniers mois" } as const;

function Rank({ rank }: { rank: number }) {
  return <span aria-label={`Rang ${rank}`} className="shrink-0 text-center font-display text-2xl leading-none font-bold text-primary tabular-nums">{rank}</span>;
}
function WinnerRow({ entry, rank }: { entry: Winner; rank: number }) {
  return (
    <li>
      <Link href={`/amis/${entry.playerId}`}
        className="grid min-h-14 grid-cols-[1.4rem_2.5rem_minmax(0,1fr)_2rem_2.5rem] items-center gap-2 rounded-md py-2 text-sm sm:grid-cols-[1.6rem_2.5rem_minmax(0,1fr)_3.25rem_3rem] hover:bg-accent">
        <Rank rank={rank} />
        <PlayerAvatar name={entry.name} size={40} plain />
        <span className="min-w-0">
          <span className="block leading-tight font-bold wrap-anywhere">{entry.name}</span>
          <span className="block text-xs text-muted-foreground">{entry.totalPlays} partie{entry.totalPlays !== 1 ? "s" : ""}</span>
        </span>
        <span className="text-right font-heading font-bold tabular-nums" aria-label={entry.winCount + " victoires"}>{entry.winCount}</span>
        <span className="text-right text-xs text-muted-foreground tabular-nums">{entry.totalPlays ? entry.winRate + " %" : "—"}</span>
      </Link>
    </li>
  );
}

function Podium({ winners }: { winners: { entry: Winner; rank: number }[] }) {
  const groups = podiumGroups(winners);
  if (!groups) return winners.some((row, i) => row.rank <= 3 && winners[i + 1]?.rank === row.rank) ?
    <p className="rounded-lg bg-secondary px-3 py-2 text-xs text-muted-foreground">Égalité sur le podium : le tableau conserve les rangs égaux.</p> : null;
  return (
    <div aria-label="Podium" className="grid grid-cols-3 items-end gap-1.5 sm:gap-2">
      {groups.map(({ rank, entries }) => (
        <div key={rank} className={cn("grid min-w-0 content-center justify-items-center gap-2 rounded-t-xl rounded-b-sm border bg-secondary px-1 py-3 text-center sm:px-2",
          rank === 1 ? "min-h-36 border-primary bg-accent sm:min-h-40" : "min-h-28 sm:min-h-32")}>
          <Rank rank={rank} />
          <div className="flex flex-wrap justify-center gap-1">
            {entries.map(e => <PlayerAvatar key={e.playerId} name={e.name} size={entries.length === 1 ? 44 : 24} plain />)}
          </div>
          <p className="min-w-0 text-xs leading-tight font-bold wrap-anywhere sm:text-sm">
            {entries.map(e => e.name).join(" & ")}
          </p>
          <p className="font-display text-3xl leading-none font-bold tabular-nums">{entries[0].winCount}</p>
          <p className="text-[11px] leading-snug text-muted-foreground">
            victoire{entries[0].winCount !== 1 ? "s" : ""}{entries.length > 1 ? " chacun" : ""}
          </p>
        </div>
      ))}
    </div>
  );
}

export default async function LeaderboardPage({ searchParams }: Props) {
  const sp = await searchParams;
  const period: LeaderboardPeriod = sp.period === "year" || sp.period === "3months" ? sp.period : "all";
  const gameId = typeof sp.jeu === "string" ? sp.jeu : "";
  const [topGames, topGuests, topWinners, games] = await Promise.all([
    getMostPlayedGames(period), getMostPresentGuests(period),
    getMostWinningGuests(period, 10, gameId || undefined), rankingGames(),
  ]);
  const rankedWinners = competitionRanks(topWinners, (a, b) => a.winCount === b.winCount && a.winRate === b.winRate);
  const rankedGames = competitionRanks(topGames, (a, b) => a.playCount === b.playCount);
  const rankedGuests = competitionRanks(topGuests, (a, b) => a.nightCount === b.nightCount);
  const bounds = nightDateFilter(period);
  const periodDescription = bounds?.gte instanceof Date ? "Depuis le " + formatFullDate(bounds.gte) : "Toutes les dates";

  return (
    <div className="min-w-0 space-y-5 py-4">
      <JournalNav current="/leaderboard" />
      <JournalHeading title="Classements" description="Les victoires, les jeux qui sortent et les habitués de tes soirées."
        actions={<Link href="/amis" className={buttonVariants({ variant: "outline" })}>Voir mes amis</Link>} />
      <div className="flex flex-wrap items-center gap-3">
        <nav aria-label="Période du classement" className="flex max-w-full flex-wrap gap-1 rounded-lg border border-field bg-card p-1">
          {(Object.keys(periods) as LeaderboardPeriod[]).map(p => {
            const params = new URLSearchParams();
            if (p !== "all") params.set("period", p);
            if (gameId) params.set("jeu", gameId);
            return <Link key={p} href={params.size ? "/leaderboard?" + params : "/leaderboard"}
              aria-current={p === period ? "page" : undefined}
              className="inline-flex min-h-11 items-center rounded-md px-2 text-xs font-semibold text-muted-foreground aria-[current=page]:bg-accent aria-[current=page]:text-primary hover:bg-muted sm:px-3 sm:text-sm">{periods[p]}</Link>;
          })}
        </nav>
        <p className="text-sm text-muted-foreground">{periodDescription}</p>
      </div>
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.9fr)]">
        <section aria-label="Plus grands gagnants" className="min-w-0 space-y-4 rounded-xl border bg-card p-3 sm:p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-heading text-xl font-extrabold">Les plus grands gagnants</h2>
            <span className="rounded-md bg-secondary px-2 py-1 text-[11px] font-bold tracking-wider uppercase">Victoires</span>
          </div>
          <form action="/leaderboard" method="get" className="space-y-1">
            <input type="hidden" name="period" value={period} />
            <label htmlFor="ranking-game" className="text-xs font-medium text-muted-foreground">Filtrer les victoires par jeu</label>
            <div className="flex gap-2">
              <select id="ranking-game" aria-label="Jeu du classement" name="jeu" defaultValue={gameId} key={gameId}
                className="min-h-11 min-w-0 flex-1 rounded-lg border border-field bg-card px-2">
                <option value="">Tous les jeux</option>
                {games.map(g => <option key={g.id} value={g.id}>{g.name}{g.outside && " · Hors collection"}</option>)}
              </select>
              <button className="min-h-11 rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground">Filtrer</button>
            </div>
          </form>
          {rankedWinners.length ? (
            <>
              <Podium winners={rankedWinners} />
              <div aria-hidden className="grid grid-cols-[1.4rem_2.5rem_minmax(0,1fr)_2rem_2.5rem] gap-2 border-b pb-2 text-right text-[10px] font-bold tracking-wide text-muted-foreground uppercase sm:grid-cols-[1.6rem_2.5rem_minmax(0,1fr)_3.25rem_3rem]">
                <span className="col-span-3 text-left">Joueur</span><span>Vict.</span><span>Taux</span>
              </div>
              <ul className="divide-y" aria-label="Classement des victoires">
                {rankedWinners.map(({ entry, rank }) => <WinnerRow key={entry.playerId} entry={entry} rank={rank} />)}
              </ul>
            </>
          ) : <EmptyState icon={Crown} title="Pas encore de gagnant enregistré"
            description={gameId ? "Aucune victoire pour ce jeu sur cette période." : period === "all" ? "Note les gagnants de tes parties pour les retrouver ici." : "Aucune victoire enregistrée sur cette période."} />}
          <p className="text-xs leading-relaxed text-muted-foreground">Par nombre de victoires, puis par taux de réussite. Les ex æquo conservent le même rang ; une victoire partagée compte pour chaque gagnant. Le filtre jeu ne concerne que ce classement.</p>
        </section>
        <div className="grid min-w-0 gap-4">
          <section aria-label="Jeux les plus joués" className="min-w-0 rounded-xl border bg-card p-3 sm:p-5">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-heading text-xl font-extrabold">Jeux les plus joués</h2><span className="text-xs text-muted-foreground">Parties</span>
            </div>
            {rankedGames.length ? <ul className="divide-y">
              {rankedGames.map(({ entry, rank }) => <li key={entry.gameId}>
                <Link href={`/library/${entry.gameId}`} className="grid min-h-14 grid-cols-[1.4rem_2.5rem_minmax(0,1fr)_auto] items-center gap-2 rounded-md py-2 hover:bg-accent">
                  <Rank rank={rank} /><BoxThumb game={entry} px={40} />
                  <div className="min-w-0">
                    <p className="text-sm leading-tight font-bold wrap-anywhere">{entry.name}</p>
                    <div aria-hidden className="mt-1.5 h-1.5 rounded-full bg-muted">
                      <div className="h-full rounded-full bg-teal" style={{ width: entry.playCount / topGames[0].playCount * 100 + "%" }} />
                    </div>
                  </div>
                  <span className="text-right font-heading font-bold tabular-nums" aria-label={entry.playCount + " parties"}>{entry.playCount}</span>
                </Link>
              </li>)}
            </ul> : <EmptyState icon={Gamepad2} title="Pas encore de jeu joué" description={period === "all" ? "Note une partie, à la maison ou en soirée, pour voir tes jeux apparaître ici." : "Aucune partie sur cette période."} />}
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">Toutes les parties de cette période, même hors collection.</p>
          </section>
          <section aria-label="Invités les plus présents" className="min-w-0 rounded-xl border bg-card p-3 sm:p-5">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="font-heading text-xl font-extrabold">Invités les plus présents</h2><span className="text-xs text-muted-foreground">Soirées</span>
            </div>
            {rankedGuests.length ? <ul className="divide-y">
              {rankedGuests.map(({ entry, rank }) => <li key={entry.name} className="grid min-h-14 grid-cols-[1.4rem_2.5rem_minmax(0,1fr)_auto] items-center gap-2 py-2">
                <Rank rank={rank} /><PlayerAvatar name={entry.name} size={40} plain />
                <span className="text-sm leading-tight font-bold wrap-anywhere">{entry.name}</span>
                <span className="font-heading font-bold tabular-nums" aria-label={entry.nightCount + " soirées"}>{entry.nightCount}</span>
              </li>)}
            </ul> : <EmptyState icon={Users} title="Pas encore d’invité fidèle" description={period === "all" ? "Quand tes invités répondront « oui » à tes soirées, ils apparaîtront ici." : "Aucun invité présent sur cette période."} />}
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">Nombre de soirées distinctes avec présence déclarée (RSVP oui), pas de victoires.</p>
          </section>
        </div>
      </div>
    </div>
  );
}
