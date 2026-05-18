// Carte d'un jeu proposé — vue invité avec bouton de vote (cœur).

"use client";

import { useTransition } from "react";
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

  const duration = formatDuration(game.durationMin, game.durationMax);

  function handleToggle() {
    if (!canVote) {
      if (cannotVoteReason) toast.message(cannotVoteReason);
      return;
    }
    startTransition(async () => {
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
        "h-full py-5 transition",
        iVoted && "ring-2 ring-rose-300",
      )}
    >
      <CardHeader className="px-5">
        <div className="flex items-start justify-between gap-3">
          <CardTitle className="text-base">{game.name}</CardTitle>
          <button
            type="button"
            onClick={handleToggle}
            disabled={isPending}
            aria-label={iVoted ? "Retirer mon vote" : "Voter pour ce jeu"}
            aria-pressed={iVoted}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              iVoted
                ? "bg-rose-50 text-rose-700 hover:bg-rose-100"
                : "bg-muted text-muted-foreground hover:bg-muted/70",
              !canVote && "cursor-not-allowed opacity-60",
              isPending && "opacity-50",
            )}
          >
            <Heart
              className={cn(
                "size-4 transition",
                iVoted && "fill-rose-500 text-rose-500",
              )}
            />
            <span>{voteCount}</span>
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
