// Onglet « Partis » de Mes listes : les jeux vendus ou donnés, les derniers
// partis d'abord. Leur fiche reste ouverte, avec leurs parties.

import Link from "next/link";
import { PackageOpen } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { BringGameBackButton } from "@/components/game/bring-game-back-button";
import type { PartedAction } from "@/components/game/part-game-dialog";
import { BoxThumb } from "@/components/lists/box-thumb";
import { formatFullDate } from "@/lib/format-date";
import { gameHref } from "@/lib/lists";
import type { PartedGame } from "@/server/lists";

type Props = {
  games: PartedGame[];
  bringBackAction: PartedAction;
};

export function PartedList({ games, bringBackAction }: Props) {
  if (games.length === 0) {
    return (
      <EmptyState
        icon={PackageOpen}
        title="Aucun jeu parti"
        description="Tout le monde est encore là. Pour un jeu vendu ou donné : sur sa fiche, menu ⋯ → Je m'en suis séparé."
      />
    );
  }

  return (
    <ul className="grid gap-2">
      {games.map((game) => {
        const plays = game._count.plays;
        return (
          <li key={game.id} className="grid min-w-0 items-center gap-2 rounded-lg border bg-background p-2 min-[360px]:grid-cols-[minmax(0,1fr)_auto] sm:p-3">
            <Link
              href={gameHref(game)}
              className="flex min-h-16 min-w-0 flex-1 items-center gap-3 rounded-md py-1 hover:bg-muted"
            >
              <BoxThumb game={game} px={56} />
              <span className="min-w-0 flex-1 space-y-1">
                <span className="block font-semibold wrap-anywhere">
                  {game.name}
                </span>
                <span className="block text-xs text-muted-foreground tabular-nums">
                  Parti le {formatFullDate(game.partedAt)}
                </span>
                {plays > 0 ? (
                  <span className="block text-xs text-muted-foreground tabular-nums">
                    {plays} partie{plays > 1 ? "s" : ""} au compteur
                  </span>
                ) : null}
              </span>
            </Link>
            <BringGameBackButton
              gameId={game.id}
              gameName={game.name}
              action={bringBackAction}
            />
          </li>
        );
      })}
    </ul>
  );
}
