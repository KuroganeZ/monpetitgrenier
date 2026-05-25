// Carte d'un jeu proposé — vue invité avec bouton de vote (cœur).
// Cliquer sur la card (hors ❤️) ouvre un Dialog avec les détails complets.

"use client";

import { useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Baby, Clock, Factory, Heart, PenLine, Puzzle, Users } from "lucide-react";
import type { Game, GameType } from "@prisma/client";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ComplexityDots } from "@/components/game/complexity-dots";
import { TagBadge } from "@/components/game/tag-badge";
import { cn } from "@/lib/utils";
import { formatDuration, formatPlayers, formatPlayersLong } from "@/lib/format-game";

type ToggleResult =
  | { ok: true; voted: boolean }
  | { ok: false; error: string };

type Props = {
  game: Game & {
    types: GameType[];
    parentGame: { id: string; name: string; wishlist: boolean } | null;
  };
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
  const [open, setOpen] = useState(false);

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

  // Bouton cœur réutilisé dans la card ET dans le dialog.
  const heartButton = (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        handleToggle();
      }}
      disabled={isPending}
      aria-label={optimistic.iVoted ? "Retirer mon vote" : "Voter pour ce jeu"}
      aria-pressed={optimistic.iVoted}
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        optimistic.iVoted
          ? "bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-950 dark:text-rose-300 dark:hover:bg-rose-900"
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
  );

  return (
    <>
      <Card
        role="button"
        tabIndex={0}
        onClick={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className={cn(
          "h-full cursor-pointer overflow-hidden pb-5 pt-0 transition-all duration-200",
          "hover:-translate-y-0.5 hover:shadow-md",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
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
            <div className="min-w-0 space-y-1">
              <CardTitle className="flex items-center gap-1.5 text-base">
                {game.parentGame ? (
                  <Puzzle
                    className="size-3.5 shrink-0 text-muted-foreground"
                    aria-label={`Extension de ${game.parentGame.name}`}
                  />
                ) : null}
                <span className="truncate">{game.name}</span>
              </CardTitle>
              {game.parentGame ? (
                <p className="truncate text-xs text-muted-foreground">
                  Extension de {game.parentGame.name}
                </p>
              ) : null}
              {game.types.length > 0 ? (
                <div className="flex flex-wrap gap-1">
                  {game.types.map((t) => (
                    <TagBadge key={t.id} tag={t} />
                  ))}
                </div>
              ) : null}
            </div>
            {heartButton}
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

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          {game.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={game.imageUrl}
              alt=""
              loading="lazy"
              className="-mx-4 -mt-4 mb-2 h-52 w-[calc(100%+2rem)] rounded-t-xl object-cover"
            />
          ) : null}

          <DialogHeader>
            <div className="flex items-start justify-between gap-3">
              <DialogTitle className="text-xl">{game.name}</DialogTitle>
              {heartButton}
            </div>
          </DialogHeader>

          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary" className="gap-1 font-normal">
              <Users className="size-3" />
              {formatPlayersLong(game.minPlayers, game.maxPlayers)}
            </Badge>
            {duration ? (
              <Badge variant="secondary" className="gap-1 font-normal">
                <Clock className="size-3" />
                {duration}
              </Badge>
            ) : null}
            {game.minAge != null ? (
              <Badge variant="secondary" className="gap-1 font-normal">
                <Baby className="size-3" />
                {game.minAge}+
              </Badge>
            ) : null}
            {game.complexity != null ? (
              <Badge variant="secondary" className="gap-1 font-normal">
                <PenLine className="size-3" />
                <ComplexityDots value={game.complexity} />
              </Badge>
            ) : null}
          </div>

          {game.description ? (
            <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">
              {game.description}
            </p>
          ) : (
            <p className="text-sm italic text-muted-foreground">
              Aucune description disponible.
            </p>
          )}

          {game.publisher || game.designer ? (
            <div className="flex flex-wrap gap-x-4 gap-y-1 border-t pt-3 text-xs text-muted-foreground">
              {game.designer ? (
                <span>par {game.designer}</span>
              ) : null}
              {game.publisher ? (
                <span className="inline-flex items-center gap-1">
                  <Factory className="size-3" />
                  {game.publisher}
                </span>
              ) : null}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
