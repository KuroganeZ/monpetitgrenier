// Page Classements — qui sont tes hits et tes habitués ?
//
// Deux classements affichés côte à côte (en grille sur lg+, pile sur
// mobile) :
//   - Jeux les plus joués (NightGame.wasPlayed=true cumulé)
//   - Invités les plus présents (RSVP YES cumulé, groupé par nom)
//
// La période est un query param ?period=all|year|3months. Les compteurs
// se mettent à jour à chaque changement de période.

import Link from "next/link";
import { Bookmark, Crown, Gamepad2, Sword, Trophy, Users } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import {
  getMostPlayedGames,
  getMostPresentGuests,
  getMostWinningGuests,
  type GameLeaderboardEntry,
  type GuestLeaderboardEntry,
  type LeaderboardPeriod,
  type WinnerLeaderboardEntry,
} from "@/server/leaderboard";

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
function rankAccent(rank: number): {
  bg: string;
  text: string;
  label: string;
} {
  if (rank === 1)
    return {
      bg: "bg-mustard-100 dark:bg-mustard-950",
      text: "text-mustard-700 dark:text-mustard-300",
      label: "🥇",
    };
  if (rank === 2)
    return {
      bg: "bg-slate-100 dark:bg-slate-800",
      text: "text-slate-700 dark:text-slate-300",
      label: "🥈",
    };
  if (rank === 3)
    return {
      bg: "bg-orange-100 dark:bg-orange-950",
      text: "text-orange-700 dark:text-orange-300",
      label: "🥉",
    };
  return {
    bg: "bg-muted",
    text: "text-muted-foreground",
    label: `${rank}`,
  };
}

function RankBadge({ rank }: { rank: number }) {
  const { bg, text, label } = rankAccent(rank);
  return (
    <span
      className={`inline-flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${bg} ${text}`}
      aria-label={`Rang ${rank}`}
    >
      {label}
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
  const href = entry.wishlist
    ? `/wishlist/${entry.gameId}`
    : `/library/${entry.gameId}`;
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
            {entry.wishlist ? (
              <Bookmark
                className="size-3.5 shrink-0 text-prune-600 dark:text-prune-400"
                aria-label="En wishlist"
              />
            ) : null}
          </p>
          <p className="text-xs text-muted-foreground">
            {entry.playCount} fois joué
            {entry.playCount > 1 ? "s" : ""}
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
      <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-sapin-100 text-sapin-700 dark:bg-sapin-950 dark:text-sapin-300">
        <Users className="size-4" />
      </div>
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
  entry: WinnerLeaderboardEntry;
  rank: number;
}) {
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <RankBadge rank={rank} />
      <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-vermillon-100 text-vermillon-700 dark:bg-vermillon-950 dark:text-vermillon-300">
        <Sword className="size-4" />
      </div>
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
    </li>
  );
}

export default async function LeaderboardPage({ searchParams }: Props) {
  const sp = await searchParams;
  const period = readPeriod(sp.period);

  // Parallélisé : les trois requêtes sont indépendantes.
  const [topGames, topGuests, topWinners] = await Promise.all([
    getMostPlayedGames(period),
    getMostPresentGuests(period),
    getMostWinningGuests(period),
  ]);

  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-title font-semibold tracking-tight">
            <Trophy className="size-7 text-mustard-600" />
            Classements
          </h1>
          <p className="mt-1 text-muted-foreground">
            Tes jeux phares et les piliers de tes soirées.
          </p>
        </div>
      </div>

      {/* Toggle période */}
      <div className="flex flex-wrap items-center gap-1 rounded-lg border bg-muted/30 p-1">
        {(["all", "year", "3months"] as const).map((p) => {
          const isActive = period === p;
          // Préserver le param period en regénérant l'URL — pas d'autre
          // params dans cette page pour l'instant.
          const href = p === "all" ? "/leaderboard" : `/leaderboard?period=${p}`;
          return (
            <Link
              key={p}
              href={href}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                isActive
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {PERIOD_LABELS[p]}
            </Link>
          );
        })}
      </div>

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
                  ? "Marque tes jeux comme 'joués' à la fin d'une soirée pour les voir apparaître ici."
                  : "Aucun jeu joué sur cette période. Change de filtre ou marque tes prochains jeux comme 'joués'."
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

      {/* Plus grands gagnants — section pleine largeur pour ne pas
          créer une 3e colonne trop serrée sur lg+. */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-muted-foreground">
          <Sword className="size-4" />
          Plus grands gagnants
        </h2>
        {topWinners.length === 0 ? (
          <EmptyState
            icon={Crown}
            title="Pas encore de gagnant enregistré"
            description={
              period === "all"
                ? "Quand tu noteras les gagnants de tes parties (bouton « Noter la partie »), ils apparaîtront ici."
                : "Aucune victoire enregistrée sur cette période."
            }
          />
        ) : (
          <ul className="divide-y rounded-xl bg-card shadow-xs">
            {topWinners.map((entry, i) => (
              <WinnerRow key={entry.name} entry={entry} rank={i + 1} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
