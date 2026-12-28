// « Noter mes jeux » (/tri) : la séance de tri. Les jeux de la collection
// pas encore notés, un par un (cf. components/game/rating-session.tsx).
// Ouverte depuis la page « Plus ».

import Link from "next/link";
import { List } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { RatingSession } from "@/components/game/rating-session";
import { formatDurationWords, formatPlayersLong } from "@/lib/format-game";
import { ratingQueue } from "@/lib/rating-session";
import { listGames } from "@/server/games";
import { getPlayAggregates } from "@/server/plays";
import { setSessionRatingAction } from "./actions";

export const metadata = { title: "Noter mes jeux — Mon Petit Grenier" };

export default async function RatingSessionPage() {
  const [games, stats] = await Promise.all([listGames(), getPlayAggregates()]);

  // Les jeux de base de la collection, sur l'étagère ou partis exceptés.
  const owned = games.filter((g) => !g.parentGameId && !g.partedAt && g.journalKey == null);
  const toRate = ratingQueue(
    owned
      .filter((g) => g.personalNote?.rating == null)
      .map((g) => ({ ...g, playCount: stats.get(g.id)?.playCount ?? 0 })),
  );
  const ratedCount = owned.length - toRate.length;

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-6xl flex-col gap-5 py-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="mb-1 text-xs font-semibold tracking-wider text-muted-foreground uppercase">Ludothèque · notation</p>
          <h1 className="text-title wrap-anywhere text-primary">Noter mes jeux</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Une boîte à la fois. Ajuste ta note par demi-point, puis valide-la.</p>
        </div>
        <Link href="/listes" className={buttonVariants({ variant: "outline" })}>
          <List aria-hidden /> Retour aux listes
        </Link>
      </header>
      <RatingSession
        alreadyRated={ratedCount}
        ownedCount={owned.length}
        games={toRate.map((g) => {
          const duration = formatDurationWords(g.durationMin, g.durationMax);
          return {
            id: g.id,
            name: g.name,
            imageUrl: g.imageUrl,
            thumbnailUrl: g.thumbnailUrl,
            bggRating: g.bggRating,
            facts: [formatPlayersLong(g.minPlayers, g.maxPlayers), duration].filter(Boolean).join(" · "),
            history:
              g.playCount > 0
                ? `Joué ${g.playCount} fois`
                : g.playedBefore
                  ? "Joué avant le journal"
                  : "Jamais sorti",
          };
        })}
        rate={setSessionRatingAction}
      />
    </div>
  );
}
