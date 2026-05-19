// Carte d'un jeu proposé — vue invité avec bouton de vote (cœur).

"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Clock, Heart, Users } from "lucide-react";
import type { Game } from "@prisma/client";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ComplexityDots } from "@/components/game/complexity-dots";
import { cn } from "@/lib/utils";
import { formatDuration, formatPlayers } from "@/lib/format-game";

type ToggleResult =
  | { ok: true; voted: boolean }
  | { ok: false; error: string };

type Props = {
  game: Game;
  nightGameId: string;
  shareCode: string;
  voteCount: number;
  iVoted: boolean;
  canVote: boolean;
  cannotVoteReason?: string;
  toggleVoteAction: (
    shareCode: string,
    nightGameId: string,
  ) => Promise<ToggleResult>;
};

export function ProposedGameCard({
  game,
  nightGameId,
  shareCode,
  voteCount,
  iVoted,
  canVote,
  cannotVoteReason,
  toggleVoteAction,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // Optimistic UI : on flippe l'état du cœur immédiatement au clic.
  // Si l'action échoue, le prochain render utilisera les props serveur
  // (inchangées) et React supprimera automatiquement l'état optimiste.
  const [optimistic, applyOptimistic] = useOptimistic(
    { voteCount, iVoted },
    (_current, nextVoted: boolean) => ({
      iVoted: nextVoted,
      voteCount: nextVoted ? voteCount + 1 : voteCount - 1,
    }),
  );

  const duration = formatDuration(game.durationMin, game.durationMax);

  function handleToggle() {
    if (!canVote) {
      if (cannotVoteReason) toast.message(cannotVoteReason);
      return;
    }
    startTransition(async () => {
      applyOptimistic(!optimistic.iVoted);
      const result = await toggleVoteAction(shareCode, nightGameId);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <Card
      className={cn(
        "h-full overflow-hidden pb-5 pt-0 transition",
        optimistic.iVoted && "ring-2 ring-rose-300",
      )}
    >
      {game.imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={game.imageUrl}
          alt=""
          loading="lazy"
          className="h-24 w-full object-cover"
        />
      ) : null}
      <CardHeader className="px-5 pt-5">
        <div className="flex items-start justify-between gap-3">
          <CardTitle className="text-base">{game.name}</CardTitle>
          <button
            type="button"
            onClick={handleToggle}
            disabled={isPending}
            aria-label={
              optimistic.iVoted ? "Retirer mon vote" : "Voter pour ce jeu"
            }
            aria-pressed={optimistic.iVoted}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              optimistic.iVoted
                ? "bg-rose-50 text-rose-700 hover:bg-rose-100"
                : "bg-muted text-muted-foreground hover:bg-muted/70",
              !canVote && "cursor-not-allowed opacity-60",
            )}
          >
            <Heart
              className={cn(
                "size-4 transition",
                optimistic.iVoted && "fill-rose-500 text-rose-500",
              )}
            />
            <span>{optimistic.voteCount}</span>
          </button>
        </div>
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
