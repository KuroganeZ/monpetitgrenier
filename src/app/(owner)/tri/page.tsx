// « Noter mes jeux » (/tri) : la séance de tri. Les jeux de la collection
// pas encore notés, un par un (cf. components/game/rating-session.tsx).
// Ouverte depuis la page « Plus ».

import { RatingSession } from "@/components/game/rating-session";
import { formatDurationWords, formatPlayersLong } from "@/lib/format-game";
import { ratingQueue } from "@/lib/rating-session";
import { listGames } from "@/server/games";
import { getPlayAggregates } from "@/server/plays";
import { setRatingAction } from "../library/[id]/actions";

export const metadata = { title: "Noter mes jeux — Mon Petit Grenier" };

export default async function RatingSessionPage() {
  const [games, stats] = await Promise.all([listGames(), getPlayAggregates()]);

  // Les jeux de base de la collection, sur l'étagère ou partis exceptés.
  const owned = games.filter((g) => !g.wishlist && !g.parentGameId && !g.partedAt);
  const toRate = ratingQueue(
    owned
      .filter((g) => g.personalNote?.rating == null)
      .map((g) => ({ ...g, playCount: stats.get(g.id)?.playCount ?? 0 })),
  );
  const ratedCount = owned.length - toRate.length;

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-5 py-4">
      <header className="space-y-1">
        <h1 className="text-title">Noter mes jeux</h1>
        <p className="text-sm text-muted-foreground">
          {ratedCount} sur {owned.length} déjà notés. Une note d&apos;un toucher, puis le
          suivant ; « Passer » le garde pour plus tard.
        </p>
      </header>
      <RatingSession
        games={toRate.map((g) => {
          const duration = formatDurationWords(g.durationMin, g.durationMax);
          return {
            id: g.id,
            name: g.name,
            imageUrl: g.imageUrl,
            thumbnailUrl: g.thumbnailUrl,
            facts: [formatPlayersLong(g.minPlayers, g.maxPlayers), duration].filter(Boolean).join(" · "),
            history:
              g.playCount > 0
                ? `Joué ${g.playCount} fois`
                : g.playedBefore
                  ? "Joué avant le journal"
                  : "Jamais sorti",
          };
        })}
        rate={setRatingAction}
      />
    </div>
  );
}
