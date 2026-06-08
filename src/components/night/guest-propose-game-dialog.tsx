// Côté invité : permet de proposer un jeu de la bibliothèque du owner
// à la soirée. Le jeu devient un NightGame normal, votable par tous les
// autres invités.
//
// Comportement :
//   - Tant que l'invité n'a pas proposé, le bouton "Proposer un jeu" est
//     visible (ou désactivé si pas RSVP YES/MAYBE — même règle que pour
//     voter).
//   - Quand l'invité a proposé, le bouton est remplacé par un encart qui
//     rappelle "Tu as proposé : [Nom]" + un lien "Retirer ma proposition".
//   - Dans le Dialog : recherche live + grille compacte de cartes. Clic
//     direct sur une carte → propose le jeu (pas de double confirmation,
//     une action irréversible serait surprenante — l'invité peut retirer
//     ensuite).
//
// Pourquoi pas une route API dédiée pour la liste des jeux ?
//   La liste est pré-chargée côté Server Component de /n/[shareCode]
//   (cf. listGamesNotInNight). Pas de fetch client, le Dialog reçoit
//   la liste finalisée en prop. Simple, sync immédiat.

"use client";

import { useState, useTransition, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Clock,
  Dices,
  Loader2,
  Plus,
  Puzzle,
  Search,
  Sparkles,
  Trash2,
  Users,
} from "lucide-react";
import type { Game, GameType } from "@prisma/client";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { TagList } from "@/components/game/tag-list";
import { formatDuration, formatPlayers } from "@/lib/format-game";
import { cn } from "@/lib/utils";

type ActionResult = { ok: true } | { ok: false; error: string };

type AvailableGame = Game & {
  types: GameType[];
  parentGame: { id: string; name: string; wishlist: boolean } | null;
};

type Props = {
  shareCode: string;
  availableGames: AvailableGame[];
  /**
   * Si l'invité a déjà proposé un jeu, infos pour afficher le rappel +
   * action de retrait. null sinon (CTA visible).
   */
  myProposal:
    | {
        nightGameId: string;
        gameName: string;
      }
    | null;
  /**
   * Vrai si l'invité peut effectivement proposer/retirer un jeu (RSVP
   * YES/MAYBE et soirée pas passée). Faux : on désactive le CTA avec
   * un message explicatif au clic.
   */
  canPropose: boolean;
  /** Raison à afficher dans un toast quand canPropose est faux. */
  cannotProposeReason?: string;
  proposeAction: (
    shareCode: string,
    gameId: string,
  ) => Promise<ActionResult>;
  unproposeAction: (
    shareCode: string,
    nightGameId: string,
  ) => Promise<ActionResult>;
};

export function GuestProposeGameDialog({
  shareCode,
  availableGames,
  myProposal,
  canPropose,
  cannotProposeReason,
  proposeAction,
  unproposeAction,
}: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [isPending, startTransition] = useTransition();
  const [pendingGameId, setPendingGameId] = useState<string | null>(null);

  // Filtre client-side sur le nom + designer + éditeur. On limite la
  // liste affichée à 30 résultats pour ne pas exploser le rendu si
  // l'invité a une grosse biblio en face.
  const filteredGames = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return availableGames.slice(0, 30);
    return availableGames
      .filter((g) => {
        const haystack = [g.name, g.publisher, g.designer]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return haystack.includes(needle);
      })
      .slice(0, 30);
  }, [availableGames, search]);

  function handlePropose(gameId: string) {
    if (!canPropose) {
      if (cannotProposeReason) toast.message(cannotProposeReason);
      return;
    }
    setPendingGameId(gameId);
    startTransition(async () => {
      const result = await proposeAction(shareCode, gameId);
      setPendingGameId(null);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Jeu proposé ! Les autres pourront voter pour.");
      setOpen(false);
      setSearch("");
      router.refresh();
    });
  }

  function handleUnpropose() {
    if (!myProposal) return;
    startTransition(async () => {
      const result = await unproposeAction(shareCode, myProposal.nightGameId);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Proposition retirée.");
      router.refresh();
    });
  }

  // État 1 : l'invité a déjà proposé un jeu. On affiche un encart de
  // confirmation avec un bouton "Retirer" — pas de Dialog nécessaire.
  if (myProposal) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm dark:border-emerald-900 dark:bg-emerald-950">
        <p className="flex items-center gap-2 text-emerald-900 dark:text-emerald-200">
          <Sparkles className="size-4 shrink-0" />
          <span>
            Tu as proposé{" "}
            <span className="font-semibold">{myProposal.gameName}</span> à la
            soirée.
          </span>
        </p>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleUnpropose}
          disabled={isPending || !canPropose}
          className="text-emerald-900 hover:bg-emerald-100 dark:text-emerald-200 dark:hover:bg-emerald-900"
        >
          {isPending ? (
            <Loader2 className="animate-spin" />
          ) : (
            <Trash2 />
          )}
          Retirer ma proposition
        </Button>
      </div>
    );
  }

  // État 2 : pas encore proposé. Bouton + Dialog de recherche.
  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => {
          if (!canPropose) {
            if (cannotProposeReason) toast.message(cannotProposeReason);
            return;
          }
          setOpen(true);
        }}
        disabled={!canPropose || availableGames.length === 0}
        title={
          !canPropose
            ? cannotProposeReason
            : availableGames.length === 0
              ? "Plus aucun jeu disponible dans la bibliothèque"
              : undefined
        }
        className="w-full sm:w-auto"
      >
        <Plus />
        Aucun ne te plaît ? Propose un autre jeu
      </Button>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setSearch("");
        }}
      >
        <DialogContent className="max-h-[85vh] gap-4 overflow-hidden sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Propose un jeu de la bibliothèque</DialogTitle>
            <DialogDescription>
              Choisis un jeu, il rejoindra la liste des jeux proposés et les
              autres pourront voter pour. Tu pourras le retirer ensuite si tu
              changes d&apos;avis.
            </DialogDescription>
          </DialogHeader>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un jeu..."
              className="pl-9"
              autoFocus
            />
          </div>

          {filteredGames.length === 0 ? (
            <p className="py-8 text-center text-sm italic text-muted-foreground">
              Aucun jeu ne correspond.
            </p>
          ) : (
            <div className="-mx-1 grid max-h-[55vh] grid-cols-1 gap-2 overflow-y-auto px-1 sm:grid-cols-2">
              {filteredGames.map((g) => {
                const duration = formatDuration(g.durationMin, g.durationMax);
                const isLoading = pendingGameId === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => handlePropose(g.id)}
                    disabled={isPending}
                    className={cn(
                      "group flex items-start gap-3 rounded-lg border bg-card p-3 text-left transition",
                      "hover:border-foreground/30 hover:shadow-sm",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      "disabled:cursor-not-allowed disabled:opacity-60",
                    )}
                  >
                    {g.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={g.thumbnailUrl ?? g.imageUrl}
                        alt=""
                        loading="lazy"
                        className="size-14 shrink-0 rounded-md object-cover"
                      />
                    ) : (
                      <div className="flex size-14 shrink-0 items-center justify-center rounded-md bg-gradient-to-br from-amber-50 to-amber-100 text-amber-700 dark:from-amber-950 dark:to-amber-900 dark:text-amber-300">
                        <Dices className="size-6 opacity-60" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="flex items-center gap-1.5 text-sm font-medium">
                        {g.parentGame ? (
                          <Puzzle
                            className="size-3.5 shrink-0 text-muted-foreground"
                            aria-label={`Extension de ${g.parentGame.name}`}
                          />
                        ) : null}
                        <span className="min-w-0 flex-1 truncate">{g.name}</span>
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge
                          variant="secondary"
                          className="gap-1 font-normal"
                        >
                          <Users className="size-3" />
                          {formatPlayers(g.minPlayers, g.maxPlayers)}
                        </Badge>
                        {duration ? (
                          <Badge
                            variant="secondary"
                            className="gap-1 font-normal"
                          >
                            <Clock className="size-3" />
                            {duration}
                          </Badge>
                        ) : null}
                      </div>
                      <TagList tags={g.types} max={3} size="sm" />
                    </div>
                    {isLoading ? (
                      <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" />
                    ) : (
                      <Plus className="size-4 shrink-0 text-muted-foreground transition group-hover:text-foreground" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
