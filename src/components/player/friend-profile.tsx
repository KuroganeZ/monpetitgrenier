// Fiche commune : même données et actions depuis le carnet et la route historique.

import { SharedPlays } from "@/components/player/shared-plays";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Dices, Trophy } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PlayerAvatar } from "@/components/player/player-avatar";
import { PlayerManage } from "@/components/player/player-manage";
import { getPlayerDetail, type PlayerSummary } from "@/server/players";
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
} from "@/app/(owner)/amis/actions";
import { PlayerLookPicker } from "@/components/player/player-look-picker";
import { getPlayerLooks } from "@/server/players";
import { JournalMetrics } from "@/components/journal/journal-chrome";

export async function FriendProfile({ id, everyone, avec, jeu, page = false }: { id: string; everyone: PlayerSummary[]; avec?: string; jeu?: string; page?: boolean }) {
  const [player, collection, looks] = await Promise.all([
    getPlayerDetail(id),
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
  const Heading = page ? "h1" : "h2";
  const others = everyone
    .filter((p) => p.id !== player.id)
    .map((p) => ({ id: p.id, name: p.name }))
    .sort((a, b) => a.name.localeCompare(b.name, "fr"));

  return (
    <article aria-label={"Profil de " + player.name} className="min-w-0 space-y-5" data-friend-profile={player.id}>
      <header className="space-y-4 rounded-xl border bg-card p-4 sm:p-5">
        <div className="flex items-center gap-4 py-2">
          <PlayerAvatar name={player.name} size={72} decorative={false} />
          <div className="min-w-0 space-y-1">
            <Heading className="font-display text-4xl leading-none font-bold text-primary uppercase wrap-anywhere">{player.name}</Heading>
            <p className="text-sm text-muted-foreground wrap-anywhere">{playerCountsLine(player)}
              {player.nightCount > 0 && ` · ${player.nightCount} soirée${player.nightCount > 1 ? "s" : ""}`}
            </p>
            {player.recentPlays[0] && <p className="text-xs text-muted-foreground">Dernière partie : {formatPlayDate(player.recentPlays[0].playedAt)}</p>}
            {player.favoriteGame && <p className="text-sm text-muted-foreground wrap-anywhere">
              Sort souvent <Link href={`/library/${player.favoriteGame.id}`} className="font-semibold text-primary hover:underline">{player.favoriteGame.name}</Link> ({player.favoriteGame.count} fois)
            </p>}
          </div>
        </div>
        <JournalMetrics compact items={[
          { value: player.playCount, label: "parties" },
          { value: player.winCount, label: "victoires" },
          { value: rate === null ? "—" : rate + " %", label: "réussite" },
        ]} />
      </header>

      <SharedPlays player={player} everyone={everyone} selected={avec} gameId={jeu} />

      <section className="rounded-xl border bg-card p-3 sm:p-4">
        <h2 className="mb-3 font-heading font-bold">Son jeton</h2>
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
      </section>

      {topGames.length > 0 ? (
        <section className="space-y-3">
          <h2 className="font-heading text-lg font-extrabold">
            Ses jeux
          </h2>
          <ul className="min-w-0 divide-y rounded-xl border bg-card">
            {topGames.map((g) => (
              <li key={g.id}>
                <Link
                  href={`/library/${g.id}`}
                  className="flex min-h-16 items-center gap-3 px-3 py-2 transition active:bg-muted/50 md:hover:bg-muted/40"
                >
                  <BoxThumb game={g} px={40} />
                  <span className="min-w-0 flex-1 font-semibold wrap-anywhere">
                    {g.name}
                  </span>
                  <span className="max-w-[7rem] shrink-0 text-right text-xs text-muted-foreground tabular-nums wrap-anywhere">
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
          <h2 className="font-heading text-lg font-extrabold">
            Jamais essayé avec toi
          </h2>
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 2xl:grid-cols-6">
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
        <h2 className="font-heading text-lg font-extrabold">
          Dernières parties
        </h2>
        {player.recentPlays.length === 0 ? (
          <EmptyState
            icon={Dices}
            title="Aucune partie"
            description="Ses scores ont été retirés, ou fusionnés dans une autre fiche."
          />
        ) : (
          <ul className="min-w-0 divide-y rounded-xl border bg-card">
            {player.recentPlays.map((p) => (
              <li key={p.playId}>
                <Link
                  href={`/history?jeu=${encodeURIComponent(p.game.id)}&partie=${encodeURIComponent(p.playId)}#partie-${encodeURIComponent(p.playId)}`}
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
                    <span className="block font-semibold wrap-anywhere">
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

      <div className="rounded-xl border bg-card p-3 sm:p-4">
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
    </article>
  );
}
