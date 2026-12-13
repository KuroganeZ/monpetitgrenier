// La fiche d'un ami : ce qu'il a joué, et de quoi corriger sa fiche.

import { SharedPlays } from "@/components/player/shared-plays";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Dices, Trophy } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PlayerAvatar } from "@/components/player/player-avatar";
import { PlayerManage } from "@/components/player/player-manage";
import { getPlayerDetail, listPlayers } from "@/server/players";
import { BoxThumb } from "@/components/lists/box-thumb";
import { listGames } from "@/server/games";
import { neverTriedGames, playerCountsLine, winRate } from "@/lib/player-stats";

/** Ses jeux les plus joués, et les idées de jeux à lui faire découvrir. */

const IDEAS = 6;
import { formatPlayDate } from "@/lib/format-date";
import {
  deletePlayerAction,
  mergePlayersAction,
  renamePlayerAction,
  setPlayerLookAction,
} from "../actions";
import { PlayerLookPicker } from "@/components/player/player-look-picker";
import { getPlayerLooks } from "@/server/players";
import type { Metadata } from "next";
import { pageTitle } from "@/lib/page-title";
import { ownerPlayerName } from "@/server/page-titles";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const name = await ownerPlayerName(id);
  return { title: pageTitle(name, "Mes amis") };
}

type Props = {
  searchParams: Promise<{ avec?: string; jeu?: string }>;
  params: Promise<{ id: string }>;
};

export default async function FriendPage({ params, searchParams }: Props) {
  const { avec, jeu } = await searchParams;
  const { id } = await params;
  const [player, everyone, collection, looks] = await Promise.all([
    getPlayerDetail(id),
    listPlayers(),
    listGames(),
    // Server Component : rendu par requête, lire l'heure ici est correct.
    getPlayerLooks(new Date()),
  ]);
  if (!player) notFound();
  const allLooks = Object.values(looks);
  const mine = allLooks.find((l) => l.id === player.id);

  const topGames = player.games;
  // Des idées pour la prochaine fois : seulement s'il a déjà joué avec toi,
  // sinon c'est toute la ludothèque.
  const ideas =
    player.playCount > 0
      ? neverTriedGames(
          collection
            .filter((g) => g.parentGameId == null)
            .map((g) => ({
              id: g.id,
              name: g.name,
              imageUrl: g.imageUrl,
              thumbnailUrl: g.thumbnailUrl,
              rating: g.personalNote?.rating ?? null,
              bggRating: g.bggRating,
            })),
          new Set(player.games.map((g) => g.id)),
        )
      : [];

  const rate = winRate(player);
  const others = everyone
    .filter((p) => p.id !== player.id)
    .map((p) => ({ id: p.id, name: p.name }))
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));

  return (
    <div className="flex flex-col gap-6 py-2">
      <Link
        href="/amis"
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Mes amis
      </Link>

      <header className="flex items-center gap-4 rounded-3xl bg-[#123d35] p-5 text-[#fff9ed]">
        <PlayerAvatar name={player.name} size={88} decorative={false} />
        <div className="min-w-0 space-y-1">
          <h1 className="wrap-anywhere font-serif text-3xl">
            {player.name}
          </h1>
          <p className="text-sm text-white/85">
            {playerCountsLine(player)}
            {rate != null ? ` · ${rate} % de victoires` : ""}
            {player.nightCount > 0
              ? ` · ${player.nightCount} soirée${player.nightCount > 1 ? "s" : ""}`
              : ""}
          </p>
          {player.favoriteGame ? (
            <p className="text-sm text-white/85">
              Sort souvent{" "}
              <Link
                href={`/library/${player.favoriteGame.id}`}
                className="font-medium text-[#ffcd83] underline-offset-4 hover:underline"
              >
                {player.favoriteGame.name}
              </Link>{" "}
              ({player.favoriteGame.count} fois)
            </p>
          ) : null}
        </div>
      </header>

      <SharedPlays player={player} everyone={everyone} selected={avec} gameId={jeu} />

      <PlayerLookPicker
        playerId={player.id}
        name={player.name}
        current={{ die: mine?.die ?? null, color: mine?.color ?? null }}
        // Les jetons des autres : pris, avec le prénom de qui le porte.
        taken={allLooks
          .filter((l) => l.id !== player.id && l.die != null && l.color != null)
          .map((l) => ({ die: l.die!, color: l.color!, name: l.name }))}
        action={setPlayerLookAction}
      />

      {topGames.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
            Ses jeux
          </h2>
          <ul className="divide-y overflow-hidden rounded-xl bg-card shadow-xs">
            {topGames.map((g) => (
              <li key={g.id}>
                <Link
                  href={`/library/${g.id}`}
                  className="flex min-h-16 items-center gap-3 px-3 py-2 transition active:bg-muted/50 md:hover:bg-muted/40"
                >
                  <BoxThumb game={g} px={40} />
                  <span className="min-w-0 flex-1 truncate font-medium">
                    {g.name}
                  </span>
                  <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
                    {playerCountsLine({ playCount: g.plays, winCount: g.wins })}
                    {g.plays >= 3 && <span className="block text-right font-bold">{winRate({ playCount: g.plays, winCount: g.wins })} %</span>}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {ideas.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
            Jamais essayé avec toi
          </h2>
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-6">
            {ideas.slice(0, IDEAS).map((g) => (
              <li key={g.id}>
                <Link
                  href={`/library/${g.id}`}
                  className="flex flex-col items-center gap-1.5 text-center"
                >
                  <BoxThumb game={g} px={56} />
                  <span className="line-clamp-2 text-xs font-medium">
                    {g.name}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {ideas.length > IDEAS ? (
            <p className="text-xs text-muted-foreground">
              Et {ideas.length - IDEAS} autre
              {ideas.length - IDEAS > 1 ? "s" : ""} dans ta ludothèque.
            </p>
          ) : null}
        </section>
      ) : null}

      <section className="space-y-3">
        <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
          Dernières parties
        </h2>
        {player.recentPlays.length === 0 ? (
          <EmptyState
            icon={Dices}
            title="Aucune partie"
            description="Ses scores ont été retirés, ou fusionnés dans une autre fiche."
          />
        ) : (
          <ul className="divide-y overflow-hidden rounded-xl bg-card shadow-xs">
            {player.recentPlays.map((p) => (
              <li key={p.playId}>
                <Link
                  href={`/library/${p.game.id}`}
                  className="flex min-h-14 items-center gap-3 px-3 py-2 transition active:bg-muted/50 md:hover:bg-muted/40"
                >
                  {p.game.thumbnailUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={p.game.thumbnailUrl}
                      alt=""
                      loading="lazy"
                      className="size-10 shrink-0 rounded-lg object-cover"
                    />
                  ) : (
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                      <Dices className="size-4 text-muted-foreground" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {p.game.name}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {formatPlayDate(p.playedAt)}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5 tabular-nums">
                    {p.won ? (
                      <Trophy
                        className="size-4 text-mustard-600"
                        aria-label="Victoire"
                      />
                    ) : null}
                    {p.score != null ? (
                      <span className="font-semibold">{p.score}</span>
                    ) : null}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <PlayerManage
        player={{
          id: player.id,
          name: player.name,
          playCount: player.playCount,
        }}
        others={others}
        renameAction={renamePlayerAction}
        mergeAction={mergePlayersAction}
        deleteAction={deletePlayerAction}
      />
    </div>
  );
}
