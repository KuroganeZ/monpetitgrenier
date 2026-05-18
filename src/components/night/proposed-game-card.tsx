// Carte d'un jeu proposé dans une soirée — vue invité (lecture seule).
// Pas de lien : on n'expose pas la fiche détaillée du jeu (vue propriétaire).

import { Clock, Users } from "lucide-react";
import type { Game } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ComplexityDots } from "@/components/game/complexity-dots";
import { formatDuration, formatPlayers } from "@/lib/format-game";

type Props = {
  game: Game;
};

export function ProposedGameCard({ game }: Props) {
  const duration = formatDuration(game.durationMin, game.durationMax);

  return (
    <Card className="h-full py-5">
      <CardHeader className="px-5">
        <CardTitle className="text-base">{game.name}</CardTitle>
      </CardHeader>

      <CardContent className="space-y-3 px-5">
        {game.description ? (
          <p className="line-clamp-3 text-xs text-muted-foreground">
            {game.description}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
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
        </div>
      </CardContent>
    </Card>
  );
}
