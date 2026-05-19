// Carte d'un jeu dans la bibliothèque (vue compacte, cliquable).
// Server Component — pas d'interactivité, juste de l'affichage.

import Link from "next/link";
import { Bookmark, Clock, Star, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ComplexityDots } from "@/components/game/complexity-dots";
import { formatDuration, formatPlayers } from "@/lib/format-game";
import { typeColorClasses } from "@/lib/type-colors";
import type { GameWithNote } from "@/server/games";

type Props = {
  game: GameWithNote;
};

export function GameCard({ game }: Props) {
  const duration = formatDuration(game.durationMin, game.durationMax);
  const rating = game.personalNote?.rating;

  return (
    <Link
      href={`/library/${game.id}`}
      className="group rounded-xl [-webkit-touch-callout:none] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Card className="h-full overflow-hidden pb-5 pt-0 transition-all duration-200 group-hover:-translate-y-0.5 group-hover:scale-[1.02] group-hover:shadow-lg group-hover:ring-2 group-hover:ring-foreground/30 group-active:scale-[0.99] group-active:ring-2 group-active:ring-foreground/30">
        {game.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={game.imageUrl}
            alt=""
            loading="lazy"
            className="h-32 w-full object-cover"
          />
        ) : null}
        <CardHeader className="px-5 pt-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <CardTitle className="text-base">{game.name}</CardTitle>
              <div className="flex flex-wrap items-center gap-1.5">
                {game.wishlist ? (
                  <Badge
                    variant="secondary"
                    className="gap-1 bg-violet-50 font-normal text-violet-700 dark:bg-violet-950 dark:text-violet-300"
                  >
                    <Bookmark className="size-3" />
                    Wishlist
                  </Badge>
                ) : null}
                {game.types.map((t) => (
                  <Badge
                    key={t.id}
                    variant="secondary"
                    className={`font-normal ${typeColorClasses(t.name)}`}
                  >
                    {t.name}
                  </Badge>
                ))}
              </div>
            </div>
            {rating ? (
              <span
                className="inline-flex shrink-0 items-center gap-0.5 text-xs font-medium text-amber-600"
                aria-label={`Note perso ${rating} sur 5`}
              >
                <Star className="size-3.5 fill-amber-500 text-amber-500" />
                {rating}
              </span>
            ) : null}
          </div>
        </CardHeader>

        <CardContent className="flex flex-wrap items-center gap-2 px-5">
          <Badge variant="secondary" className="gap-1 font-normal">
            <Users className="size-3" />
            {formatPlayers(game.minPlayers, game.maxPlayers)}
          </Badge>
          {duration ? (
            <Badge variant="secondary" className="gap-1 font-normal">
              <Clock className="size-3" />
              {duration}
            </Badge>
          ) : null}
          {game.complexity != null ? (
            <ComplexityDots value={game.complexity} className="ml-auto" />
          ) : null}
        </CardContent>
      </Card>
    </Link>
  );
}
