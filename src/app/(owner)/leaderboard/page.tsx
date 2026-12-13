// Page Classements — qui sont tes hits et tes habitués ?
//
// Deux classements affichés côte à côte (en grille sur lg+, pile sur
// mobile) :
//   - Jeux les plus joués (journal des parties, Play : soirées comprises)
//   - Invités les plus présents (RSVP YES cumulé, groupé par nom)
//
// La période est un query param ?period=all|year|3months. Les compteurs
// se mettent à jour à chaque changement de période.

import Link from "next/link";
import { Crown, Gamepad2, Sword, Trophy, Users } from "lucide-react";
import { PlayerAvatar } from "@/components/player/player-avatar";
import { EmptyState } from "@/components/shared/empty-state";
import {
  rankingGames,
  getMostPlayedGames,
  getMostPresentGuests,
  getMostWinningGuests,
  type GameLeaderboardEntry,
  type GuestLeaderboardEntry,
  type LeaderboardPeriod,
  type WinnerLeaderboardEntry,
} from "@/server/leaderboard";
import type { Metadata } from "next";
import { pageTitle } from "@/lib/page-title";

export const metadata: Metadata = { title: pageTitle("Classements") };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function readPeriod(
  v: string | string[] | undefined,
): LeaderboardPeriod {
  if (v === "year" || v === "3months") return v;
  return "all";
}

const PERIOD_LABELS: Record<LeaderboardPeriod, string> = {
  all: "Tout temps",
  year: "Cette année",
  "3months": "3 derniers mois",
};

// Couleur de la médaille selon le rang. Le top 3 a un rendu différent
// pour mettre en valeur le podium.
/**
 * La pastille du rang : le chiffre, en capitales des titres, sur un aplat
 * or, argent ou bronze pour le podium. Les médailles en émoji, à 14 px
 * dans leur pastille, ne se lisaient pas.
 */
function rankAccent(rank: number): string {
  if (rank === 1) return "bg-mustard-300 text-ink";
  if (rank === 2) return "bg-ardoise-200 text-ardoise-950";
  if (rank === 3) return "bg-vermillon-200 text-vermillon-950";
  return "bg-muted text-muted-foreground";
}

function RankBadge({ rank }: { rank: number }) {
  return (
    <span
      className={`inline-flex size-9 shrink-0 items-center justify-center rounded-full font-heading text-lg font-black tabular-nums ${rankAccent(rank)}`}
      aria-label={`Rang ${rank}`}
    >
      {rank}
    </span>
  );
}

function GameRow({
  entry,
  rank,
}: {
  entry: GameLeaderboardEntry;
  rank: number;
}) {
  const href = `/library/${entry.gameId}`;
  return (
    <li>
      <Link
        href={href}
        className="flex items-center gap-3 px-4 py-3 transition hover:bg-muted/50"
      >
        <RankBadge rank={rank} />
        {entry.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={entry.thumbnailUrl ?? entry.imageUrl}
            alt=""
            loading="lazy"
            className="size-10 shrink-0 rounded-md object-cover"
          />
        ) : (
          <div className="flex size-10 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
            <Gamepad2 className="size-4" />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 truncate font-medium">
            {entry.name}
          </p>
          <p className="text-xs text-muted-foreground">
            {entry.playCount} partie{entry.playCount > 1 ? "s" : ""}
          </p>
        </div>
      </Link>
    </li>
  );
}

function GuestRow({
  entry,
  rank,
}: {
  entry: GuestLeaderboardEntry;
  rank: number;
}) {
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <RankBadge rank={rank} />
      {/* Le jeton de l'invité, le même que partout ailleurs : avant, une
          icône « personnes » identique pour tous. */}
      <PlayerAvatar name={entry.name} size={40} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{entry.name}</p>
        <p className="text-xs text-muted-foreground">
          Présent à {entry.nightCount} soirée{entry.nightCount > 1 ? "s" : ""}
        </p>
      </div>
    </li>
  );
}

function WinnerRow({
  entry,
  rank,
}: {
  entry: WinnerLeaderboardEntry & { playerId: string };
  rank: number;
}) {
  return (
    <li>
      <Link href={`/amis/${entry.playerId}`} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/50">
      <RankBadge rank={rank} />
      <PlayerAvatar name={entry.name} size={40} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{entry.name}</p>
        <p className="text-xs text-muted-foreground">
          {entry.winCount} victoire{entry.winCount > 1 ? "s" : ""}
          {entry.totalPlays > 0 ? (
            <>
              {" "}
              sur {entry.totalPlays} partie{entry.totalPlays > 1 ? "s" : ""}{" "}
              · <span className="font-medium">{entry.winRate}%</span>
            </>
          ) : null}
        </p>
      </div>
      </Link>
    </li>
  );
}

export default async function LeaderboardPage({ searchParams }: Props) {
  const sp = await searchParams;
  const period = readPeriod(sp.period);

  const gameId = typeof sp.jeu === "string" ? sp.jeu : "";
  const [topGames, topGuests, topWinners, games] = await Promise.all([
    getMostPlayedGames(period),
    getMostPresentGuests(period),
    getMostWinningGuests(period, 10, gameId || undefined),
    rankingGames(),
  ]);

  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-[#123d35] p-5 text-[#fff9ed]">
        <div>
          <h1 className="flex items-center gap-2 font-serif text-3xl">
            <Trophy className="size-7 text-[#ffcd83]" />
            Classements
          </h1>
          <p className="mt-1 text-white/85">
            Tes jeux phares et les piliers de tes soirées.
          </p>
        </div>
        <Link href="/amis" className="font-semibold text-[#ffcd83]">Mes amis →</Link>
      </div>

      {/* Toggle période */}
      <div className="flex flex-wrap items-center gap-1 rounded-lg border bg-muted/30 p-1">
        {(["all", "year", "3months"] as const).map((p) => {
          const isActive = period === p;
          const params = new URLSearchParams();
          if (p !== "all") params.set("period", p);
          if (gameId) params.set("jeu", gameId);
          const href = params.size ? "/leaderboard?" + params : "/leaderboard";
          return (
            <Link
              key={p}
              aria-current={isActive ? "page" : undefined}
              href={href}
              className={`rounded-xl px-3 py-3 text-sm font-medium transition ${
                isActive
                  ? "bg-[#ffcd83] text-[#123d35] shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {PERIOD_LABELS[p]}
            </Link>
          );
        })}
      </div>

      {/* Plus grands gagnants — section pleine largeur pour ne pas
          créer une 3e colonne trop serrée sur lg+. */}
      <section key={period + gameId} className="space-y-3 motion-safe:animate-in motion-safe:fade-in">
        <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-muted-foreground">
          <Sword className="size-4" />
          Plus grands gagnants
        </h2>
        <form action="/leaderboard" method="get" className="flex gap-2">
          <input type="hidden" name="period" value={period} />
          <select aria-label="Jeu du classement" name="jeu" defaultValue={gameId} className="h-11 min-w-0 flex-1 rounded-xl border bg-card px-2">
            <option value="">Tous les jeux</option>
            {games.map(g => <option key={g.id} value={g.id}>{g.name}{g.outside && " · Hors collection"}</option>)}
          </select>
          <button className="rounded-xl bg-[#123d35] px-4 font-medium text-[#fff9ed]">Filtrer</button>
        </form>
        <p className="text-sm text-muted-foreground">Par nombre de victoires, puis par taux de réussite. Une victoire partagée compte pour chaque gagnant.</p>
        {topWinners.length === 0 ? (
          <EmptyState
            icon={Crown}
            title="Pas encore de gagnant enregistré"
            description={
              gameId ? "Aucune victoire pour ce jeu sur cette période." : period === "all"
                ? "Quand tu noteras les gagnants de tes parties (bouton « Noter la partie »), ils apparaîtront ici."
                : "Aucune victoire enregistrée sur cette période."
            }
          />
        ) : (
          <ul className="divide-y rounded-xl bg-card shadow-xs">
            {topWinners.map((entry) => (
              <WinnerRow key={entry.playerId} entry={entry} rank={topWinners.findIndex(w => w.winCount === entry.winCount && w.winRate === entry.winRate) + 1} />
            ))}
          </ul>
        )}
      </section>

      {/* 3 sections — 2 cols sur lg+, pile sur mobile. La 3e (gagnants)
          passe en pleine largeur sur lg pour ne pas avoir une 3e colonne
          qui serre tout le monde. */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Jeux les plus joués */}
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-muted-foreground">
            <Gamepad2 className="size-4" />
            Jeux les plus joués
          </h2>
          {topGames.length === 0 ? (
            <EmptyState
              icon={Crown}
              title="Pas encore de jeu joué"
              description={
                period === "all"
                  ? "Note une partie, à la maison ou en soirée, pour voir tes jeux apparaître ici."
                  : "Aucune partie sur cette période. Change de filtre, ou note tes prochaines parties."
              }
            />
          ) : (
            <ul className="divide-y rounded-xl bg-card shadow-xs">
              {topGames.map((entry, i) => (
                <GameRow key={entry.gameId} entry={entry} rank={i + 1} />
              ))}
            </ul>
          )}
        </section>

        {/* Invités les plus présents */}
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-muted-foreground">
            <Users className="size-4" />
            Invités les plus présents
          </h2>
          {topGuests.length === 0 ? (
            <EmptyState
              icon={Crown}
              title="Pas encore d'invité fidèle"
              description={
                period === "all"
                  ? "Quand tes invités répondront 'oui' à tes soirées, ils apparaîtront ici."
                  : "Aucun invité présent sur cette période."
              }
            />
          ) : (
            <ul className="divide-y rounded-xl bg-card shadow-xs">
              {topGuests.map((entry, i) => (
                <GuestRow key={entry.name} entry={entry} rank={i + 1} />
              ))}
            </ul>
          )}
        </section>
      </div>

    </div>
  );
}
