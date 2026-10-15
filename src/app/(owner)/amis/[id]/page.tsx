// La fiche d'un ami : ce qu'il a joué, et de quoi corriger sa fiche.

import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Dices, Trophy } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PlayerAvatar } from "@/components/player/player-avatar";
import { PlayerManage } from "@/components/player/player-manage";
import { getPlayerDetail, listPlayers } from "@/server/players";
import { playerCountsLine, winRate } from "@/lib/player-stats";
import { formatPlayDate } from "@/lib/format-date";
import {
  deletePlayerAction,
  mergePlayersAction,
  renamePlayerAction,
} from "../actions";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function FriendPage({ params }: Props) {
  const { id } = await params;
  const [player, everyone] = await Promise.all([
    getPlayerDetail(id),
    listPlayers(),
  ]);
  if (!player) notFound();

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

      <header className="flex items-center gap-4">
        <PlayerAvatar name={player.name} size={88} decorative={false} />
        <div className="min-w-0 space-y-1">
          <h1 className="truncate text-title font-semibold tracking-tight">
            {player.name}
          </h1>
          <p className="text-sm text-muted-foreground">
            {playerCountsLine(player)}
            {rate != null ? ` · ${rate} % de victoires` : ""}
          </p>
          {player.favoriteGame ? (
            <p className="text-sm text-muted-foreground">
              Sort souvent{" "}
              <Link
                href={`/library/${player.favoriteGame.id}`}
                className="font-medium text-foreground underline-offset-4 hover:underline"
              >
                {player.favoriteGame.name}
              </Link>{" "}
              ({player.favoriteGame.count} fois)
            </p>
          ) : null}
        </div>
      </header>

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
                    <span className="block text-xs capitalize text-muted-foreground">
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
        player={{ id: player.id, name: player.name, playCount: player.playCount }}
        others={others}
        renameAction={renamePlayerAction}
        mergeAction={mergePlayersAction}
        deleteAction={deletePlayerAction}
      />
    </div>
  );
}
