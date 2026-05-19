// Côté propriétaire : grille des jeux proposés pour une soirée + dialog
// pour en ajouter depuis la bibliothèque. Inclut le bouton "Retirer" sur
// chaque jeu proposé.

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Game, GameType, NightGame } from "@prisma/client";
import {
  Check,
  Circle,
  Clock,
  Heart,
  Loader2,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { typeColorClasses } from "@/lib/type-colors";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ComplexityDots } from "@/components/game/complexity-dots";
import { EmptyState } from "@/components/shared/empty-state";
import { formatDuration, formatPlayers } from "@/lib/format-game";
import { Gamepad2 } from "lucide-react";

type ActionResult = { ok: true } | { ok: false; error: string };

type GameWithType = Game & { types: GameType[] };

type NightGameWithVotes = NightGame & {
  game: GameWithType;
  votes: Array<{ participantId: string }>;
};

type Props = {
  nightId: string;
  nightGames: NightGameWithVotes[];
  availableGames: GameWithType[];
  /** Soirée passée : on affiche en plus le bouton "marquer comme joué". */
  isPast: boolean;
  proposeAction: (nightId: string, gameId: string) => Promise<ActionResult>;
  unproposeAction: (
    nightId: string,
    nightGameId: string,
  ) => Promise<ActionResult>;
  setPlayedAction: (
    nightId: string,
    nightGameId: string,
    played: boolean,
  ) => Promise<ActionResult>;
};

export function OwnerNightGames({
  nightId,
  nightGames,
  availableGames,
  isPast,
  proposeAction,
  unproposeAction,
  setPlayedAction,
}: Props) {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function handlePropose(gameId: string) {
    setPendingId(gameId);
    startTransition(async () => {
      const result = await proposeAction(nightId, gameId);
      setPendingId(null);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Jeu ajouté à la soirée");
      router.refresh();
      // Si plus aucun jeu disponible, on ferme le dialog
      if (availableGames.length <= 1) {
        setDialogOpen(false);
      }
    });
  }

  function handleRemove(nightGameId: string, gameName: string) {
    setPendingId(nightGameId);
    startTransition(async () => {
      const result = await unproposeAction(nightId, nightGameId);
      setPendingId(null);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(`${gameName} retiré de la soirée`);
      router.refresh();
    });
  }

  function handleTogglePlayed(nightGameId: string, current: boolean) {
    setPendingId(nightGameId);
    startTransition(async () => {
      const result = await setPlayedAction(nightId, nightGameId, !current);
      setPendingId(null);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(current ? "Marqué non joué" : "Marqué comme joué");
      router.refresh();
    });
  }

  const totalVotes = nightGames.reduce((sum, ng) => sum + ng.votes.length, 0);

  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex flex-wrap items-center gap-2 text-sm font-medium uppercase tracking-wide text-muted-foreground">
          <Gamepad2 className="size-4" />
          Jeux proposés ({nightGames.length})
          {totalVotes > 0 ? (
            <span className="text-xs font-normal normal-case tracking-normal text-muted-foreground">
              · {totalVotes} vote{totalVotes > 1 ? "s" : ""} au total
            </span>
          ) : null}
        </h2>
        <Button
          type="button"
          size="default"
          onClick={() => setDialogOpen(true)}
          disabled={availableGames.length === 0}
        >
          <Plus />
          Ajouter un jeu
        </Button>
      </div>

      {nightGames.length === 0 ? (
        <EmptyState
          icon={Gamepad2}
          title="Aucun jeu proposé"
          description="Propose des jeux depuis ta bibliothèque pour que les invités puissent voter."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {nightGames.map((ng) => {
            const duration = formatDuration(
              ng.game.durationMin,
              ng.game.durationMax,
            );
            return (
              <Card
                key={ng.id}
                className={cn(
                  "overflow-hidden pb-5 pt-0 transition",
                  ng.wasPlayed && "ring-2 ring-emerald-300",
                )}
              >
                {ng.game.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={ng.game.imageUrl}
                    alt=""
                    loading="lazy"
                    className="h-24 w-full object-cover"
                  />
                ) : null}
                <CardHeader className="px-5 pt-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                      <CardTitle className="text-base">
                        {ng.game.name}
                      </CardTitle>
                      {ng.game.types.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {ng.game.types.map((t) => (
                            <Badge
                              key={t.id}
                              variant="secondary"
                              className={`font-normal ${typeColorClasses(t.name)}`}
                            >
                              {t.name}
                            </Badge>
                          ))}
                        </div>
                      ) : null}
                    </div>
                    {ng.wasPlayed ? (
                      <Badge
                        variant="secondary"
                        className="gap-1 bg-emerald-50 font-normal text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                      >
                        <Check className="size-3" />
                        Joué
                      </Badge>
                    ) : null}
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 px-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary" className="gap-1 font-normal">
                      <Users className="size-3" />
                      {formatPlayers(ng.game.minPlayers, ng.game.maxPlayers)}
                    </Badge>
                    {duration ? (
                      <Badge variant="secondary" className="gap-1 font-normal">
                        <Clock className="size-3" />
                        {duration}
                      </Badge>
                    ) : null}
                    <Badge
                      variant="secondary"
                      className="gap-1 font-normal text-rose-700"
                    >
                      <Heart className="size-3 fill-rose-500 text-rose-500" />
                      {ng.votes.length}
                    </Badge>
                    {ng.game.complexity != null ? (
                      <ComplexityDots
                        value={ng.game.complexity}
                        className="ml-auto"
                      />
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {isPast ? (
                      <Button
                        type="button"
                        variant={ng.wasPlayed ? "secondary" : "outline"}
                        size="sm"
                        onClick={() => handleTogglePlayed(ng.id, ng.wasPlayed)}
                        disabled={pendingId === ng.id}
                        className={cn(
                          "flex-1",
                          ng.wasPlayed &&
                            "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950 dark:text-emerald-300 dark:hover:bg-emerald-900",
                        )}
                      >
                        {pendingId === ng.id ? (
                          <Loader2 className="animate-spin" />
                        ) : ng.wasPlayed ? (
                          <Check />
                        ) : (
                          <Circle />
                        )}
                        {ng.wasPlayed ? "Joué" : "Marquer joué"}
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleRemove(ng.id, ng.game.name)}
                      disabled={pendingId === ng.id}
                      className={isPast ? "flex-1" : "w-full"}
                    >
                      {pendingId === ng.id ? (
                        <Loader2 className="animate-spin" />
                      ) : (
                        <Trash2 />
                      )}
                      Retirer
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[80vh] overflow-hidden">
          <DialogHeader>
            <DialogTitle>Ajouter un jeu à la soirée</DialogTitle>
            <DialogDescription>
              Choisis dans ta bibliothèque ({availableGames.length} disponible
              {availableGames.length > 1 ? "s" : ""}).
            </DialogDescription>
          </DialogHeader>

          <div className="-mx-1 max-h-[50vh] overflow-y-auto px-1">
            {availableGames.length === 0 ? (
              <p className="py-6 text-center text-sm italic text-muted-foreground">
                Tous tes jeux sont déjà proposés.
              </p>
            ) : (
              <ul className="divide-y">
                {availableGames.map((game) => {
                  const duration = formatDuration(
                    game.durationMin,
                    game.durationMax,
                  );
                  return (
                    <li
                      key={game.id}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <p className="font-medium">{game.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatPlayers(game.minPlayers, game.maxPlayers)}{" "}
                          joueurs
                          {duration ? ` · ${duration}` : ""}
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handlePropose(game.id)}
                        disabled={pendingId === game.id}
                      >
                        {pendingId === game.id ? (
                          <Loader2 className="animate-spin" />
                        ) : (
                          <Plus />
                        )}
                        Proposer
                      </Button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
