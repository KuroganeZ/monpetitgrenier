// Côté propriétaire : grille des jeux proposés pour une soirée + dialog
// pour en ajouter depuis la bibliothèque. Chaque jeu montre sa boîte
// entière (carrée, comme sur l'étagère) et se retire d'un petit ✕ dans le
// coin : un gros bouton « Retirer » par carte prenait plus de place que
// le jeu lui-même. Le retrait est sans confirmation, comme avant —
// reproposer le jeu suffit à annuler.

"use client";

import { PLAYER_AID_ENABLED } from "@/lib/features";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { NightGame } from "@prisma/client";
import type { AvailableGame, NightGameCard } from "@/server/nights";
import Link from "next/link";
import {
  BookCheck,
  BookOpen,
  Check,
  Circle,
  Clock,
  Heart,
  Loader2,
  Plus,
  Puzzle,
  Search,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { TagList } from "@/components/game/tag-list";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ComplexityDots } from "@/components/game/complexity-dots";
import { NightGameScoreDialog } from "@/components/night/night-game-score-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import {
  estimateTotalDuration,
  formatDuration,
  formatMinutesAsDuration,
  formatPlayers,
} from "@/lib/format-game";
import { Gamepad2 } from "lucide-react";
import { AnimatedList } from "@/components/motion/animated-list";

type ActionResult = { ok: true } | { ok: false; error: string };

// Formes dérivées de la requête serveur (liste blanche de champs), et non
// du modèle Prisma complet. Redéclarer `Game` ici rouvrirait la fuite :
// ce composant est client, donc ses props partent au navigateur.
type NightGameWithVotes = NightGame & {
  game: NightGameCard;
  votes: Array<{ participantId: string }>;
  // « Qui connaît déjà ? » : invités qui connaissent les règles.
  knownBy: Array<{ participant: { id: string; name: string } }>;
  // Si non-null, le jeu a été proposé par un invité (pas l'owner). Sert
  // à afficher "Proposé par X" sur la card côté owner. Reflète le champ
  // ajouté côté DB par la migration "add_guest_proposed_games".
  proposedByParticipant: { id: string; name: string } | null;
  // Gagnant de la partie (si saisi via "Noter la partie"). null = coop
  // ou pas saisi.
  winnerParticipant: { id: string; name: string } | null;
  // Scores chiffrés par joueur (NightGamePlayerScore[]). Une ligne par
  // participant ayant un score saisi pour cette partie.
  playerScores: Array<{
    id: string;
    participantId: string;
    score: number;
    participant: { id: string; name: string };
  }>;
};

/**
 * Participant éligible comme gagnant : on passe les RSVP YES + MAYBE
 * (au cas où quelqu'un soit venu sans avoir RSVP YES exactement).
 * Stocké côté page hôte et passé en prop.
 */
type EligibleParticipant = { id: string; name: string };

type ScoreInput = {
  winnerParticipantId: string;
  rating: string;
  playNote: string;
  playerScores: Record<string, string>;
};

type Props = {
  nightId: string;
  nightGames: NightGameWithVotes[];
  availableGames: AvailableGame[];
  /** Soirée passée : on affiche en plus le bouton "marquer comme joué". */
  hasStarted: boolean;
  /** Participants éligibles comme gagnant (pour le dialog "Noter la partie"). */
  eligibleWinners: EligibleParticipant[];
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
  setScoreAction: (
    nightId: string,
    nightGameId: string,
    input: ScoreInput,
  ) => Promise<ActionResult>;
};

/**
 * Construit un résumé textuel compact du score d'un NightGame pour
 * l'affichage sur le bouton "Noter la partie" déjà rempli.
 *
 * Le score affiché est celui du gagnant (lookup dans playerScores via
 * winnerParticipantId). Si aucun gagnant n'est désigné mais qu'il y a
 * des scores, on affiche le score maximum (heuristique raisonnable).
 *
 * Exemples :
 *   - "🏆 Alice · ★4 · 156 pts"
 *   - "🏆 Coop · ★5"
 *   - "★3 · 156 pts max"
 *   - "Bonne partie !"
 *   - null si rien n'est rempli
 */
function buildScoreSummary(ng: NightGameWithVotes): string | null {
  const parts: string[] = [];
  if (ng.winnerParticipant) {
    parts.push(`🏆 ${ng.winnerParticipant.name}`);
  }
  if (ng.rating != null) {
    parts.push("★".repeat(ng.rating));
  }
  // Score à afficher : celui du gagnant s'il est désigné, sinon le max.
  const winnerScoreEntry = ng.winnerParticipantId
    ? ng.playerScores.find((s) => s.participantId === ng.winnerParticipantId)
    : null;
  if (winnerScoreEntry) {
    parts.push(`${winnerScoreEntry.score} pts`);
  } else if (!ng.winnerParticipant && ng.playerScores.length > 0) {
    const maxScore = Math.max(...ng.playerScores.map((s) => s.score));
    parts.push(`${maxScore} pts max`);
  }

  if (parts.length === 0) {
    // Cas où seul un commentaire est saisi : on l'affiche tronqué.
    if (ng.playNote && ng.playNote.trim().length > 0) {
      return ng.playNote.length > 40
        ? ng.playNote.slice(0, 40) + "…"
        : ng.playNote;
    }
    return null;
  }
  return parts.join(" · ");
}

export function OwnerNightGames({
  nightId,
  nightGames,
  availableGames,
  hasStarted,
  eligibleWinners,
  proposeAction,
  unproposeAction,
  setPlayedAction,
  setScoreAction,
}: Props) {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [, startTransition] = useTransition();

  // Filtrage live de la liste des jeux disponibles dans le dialog.
  const filteredAvailable = (() => {
    const q = searchQuery.trim().toLowerCase();
    if (q === "") return availableGames;
    return availableGames.filter((g) => {
      const haystack = [
        g.name,
        g.publisher,
        g.designer,
        ...g.types.map((t) => t.name),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  })();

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
  const totalDuration = estimateTotalDuration(nightGames.map((ng) => ng.game));

  return (
    <>
      {/* Titre et bouton sur une ligne, le détail (votes, durée) dessous :
          collés au titre, ils le faisaient passer sur deux lignes. */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-muted-foreground">
            <Gamepad2 className="size-4" />
            Jeux proposés ({nightGames.length})
          </h2>
          {totalVotes > 0 || totalDuration != null ? (
            <p className="text-xs text-muted-foreground">
              {[
                totalVotes > 0
                  ? `${totalVotes} vote${totalVotes > 1 ? "s" : ""} au total`
                  : null,
                totalDuration != null
                  ? `~${formatMinutesAsDuration(totalDuration)} si vous jouez à tout`
                  : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          ) : null}
        </div>
        <Button
          type="button"
          size="default"
          onClick={() => setDialogOpen(true)}
          disabled={availableGames.length === 0}
          className="shrink-0"
        >
          <Plus />
          Ajouter un jeu
        </Button>
      </div>

      {nightGames.length === 0 ? (
        <EmptyState
          icon={Gamepad2}
          mascot="reflexion"
          title="Aucun jeu proposé"
          description="Propose des jeux depuis ta ludothèque pour que les invités puissent voter."
        />
      ) : (
        <AnimatedList className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {nightGames.map((ng) => {
            const duration = formatDuration(
              ng.game.durationMin,
              ng.game.durationMax,
            );
            return (
              <Card
                key={ng.id}
                className={cn(
                  "relative py-5 transition",
                  ng.wasPlayed && "ring-2 ring-sapin-300",
                )}
              >
                <button
                  type="button"
                  onClick={() => handleRemove(ng.id, ng.game.name)}
                  disabled={pendingId === ng.id}
                  aria-label={`Retirer ${ng.game.name} de la soirée`}
                  title="Retirer de la soirée"
                  className="absolute right-2 top-2 flex size-9 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-50"
                >
                  {pendingId === ng.id ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <X className="size-4" />
                  )}
                </button>
                <CardHeader className="px-5 pr-12">
                  <div className="flex items-start gap-3">
                    {/* La boîte entière, comme sur l'étagère : l'ancien
                        bandeau de 96 px de haut la rognait, et un jeu sans
                        image n'avait rien. */}
                    <div className="relative aspect-square w-16 shrink-0 overflow-hidden rounded-md bg-muted shadow-box ring-1 ring-foreground/10">
                      {(ng.game.imageUrl ?? ng.game.thumbnailUrl) ? (
                        <GameImage
                          imageUrl={ng.game.imageUrl}
                          thumbnailUrl={ng.game.thumbnailUrl}
                          sizes="64px"
                          fit="contain"
                        />
                      ) : (
                        <GamePlaceholder
                          name={ng.game.name}
                          size="sm"
                          className="size-full"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      {/* line-clamp-2 + icône inline (même pattern que
                          game-card / proposed-game-card pour les titres
                          longs d'extensions). */}
                      <CardTitle className="line-clamp-2 text-base">
                        {ng.game.parentGame ? (
                          <Puzzle
                            className="mr-1 inline-block size-3.5 -translate-y-px text-muted-foreground"
                            aria-label={`Extension de ${ng.game.parentGame.name}`}
                          />
                        ) : null}
                        {ng.game.name}
                      </CardTitle>
                      {ng.game.parentGame ? (
                        <p className="truncate text-xs text-muted-foreground">
                          Extension de {ng.game.parentGame.name}
                        </p>
                      ) : null}
                      {/* Badge "Proposé par X" pour les jeux suggérés par
                          un invité (ng.proposedByParticipant non-null).
                          Permet au owner de voir d'un coup d'œil quelles
                          propositions viennent de qui. */}
                      {ng.proposedByParticipant ? (
                        <p className="inline-flex items-center gap-1 text-xs text-sapin-700 dark:text-sapin-300">
                          <Sparkles className="size-3" />
                          Proposé par {ng.proposedByParticipant.name}
                        </p>
                      ) : null}
                      {(() => {
                        const owned = (ng.game.extensions ?? []).filter(
                          (e) => !e.wishlist,
                        );
                        return owned.length > 0 ? (
                          <p className="text-xs text-muted-foreground">
                            <Puzzle
                              className="mr-1 inline-block size-3 -translate-y-px"
                              aria-hidden
                            />
                            Extension{owned.length > 1 ? "s" : ""} dispo :{" "}
                            {owned.map((e) => e.name).join(", ")}
                          </p>
                        ) : null;
                      })()}
                      {PLAYER_AID_ENABLED && ng.game.playerAid ? (
                        <Link
                          href={`/library/${ng.game.id}/table`}
                          className="inline-flex items-center gap-1 text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                        >
                          <BookOpen className="size-3" aria-hidden />
                          Aide de jeu
                        </Link>
                      ) : null}
                      <TagList tags={ng.game.types} max={4} size="sm" />
                    </div>
                    {ng.wasPlayed ? (
                      <Badge
                        variant="secondary"
                        className="gap-1 bg-sapin-50 font-normal text-sapin-700 dark:bg-sapin-300/15 dark:text-sapin-300"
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
                      className="gap-1 font-normal text-vermillon-700 dark:text-vermillon-300"
                    >
                      <Heart className="size-3 fill-vermillon-500 text-vermillon-500" />
                      {ng.votes.length}
                    </Badge>
                    {ng.game.complexity != null ? (
                      <ComplexityDots
                        value={ng.game.complexity}
                        className="ml-auto"
                      />
                    ) : null}
                  </div>
                  {/* Qui pourra aider à expliquer : dit par les invités
                      eux-mêmes (« Je connais les règles »). */}
                  {ng.knownBy.length > 0 ? (
                    <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
                      <BookCheck
                        className="mt-px size-3.5 shrink-0 text-sapin-600 dark:text-sapin-400"
                        aria-hidden
                      />
                      <span>
                        Connu de{" "}
                        {ng.knownBy.map((k) => k.participant.name).join(", ")}
                      </span>
                    </p>
                  ) : null}
                  {hasStarted ? (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant={ng.wasPlayed ? "secondary" : "outline"}
                        size="sm"
                        onClick={() => handleTogglePlayed(ng.id, ng.wasPlayed)}
                        disabled={pendingId === ng.id}
                        className={cn(
                          "flex-1",
                          ng.wasPlayed &&
                            "bg-sapin-50 text-sapin-700 hover:bg-sapin-100 dark:bg-sapin-300/15 dark:text-sapin-300 dark:hover:bg-sapin-300/25",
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
                    </div>
                  ) : null}

                  {/* Noter la partie : visible uniquement quand wasPlayed=true.
                      Le Dialog gère son propre déclencheur (bouton plein
                      largeur avec mini résumé si déjà saisi). */}
                  {ng.wasPlayed ? (
                    <NightGameScoreDialog
                      nightId={nightId}
                      nightGameId={ng.id}
                      gameName={ng.game.name}
                      participants={eligibleWinners}
                      initial={{
                        winnerParticipantId: ng.winnerParticipantId ?? "",
                        rating: ng.rating != null ? String(ng.rating) : "",
                        playNote: ng.playNote ?? "",
                        // Reconstruit le dict depuis l'array DB pour
                        // l'UI : on retrouve { participantId: "score" }
                        // pour chaque ligne saisie.
                        playerScores: Object.fromEntries(
                          ng.playerScores.map((s) => [
                            s.participantId,
                            String(s.score),
                          ]),
                        ),
                      }}
                      hasExistingScore={
                        ng.winnerParticipantId != null ||
                        ng.rating != null ||
                        ng.playNote != null ||
                        ng.playerScores.length > 0
                      }
                      summary={buildScoreSummary(ng)}
                      action={setScoreAction}
                    />
                  ) : null}
                </CardContent>
              </Card>
            );
          })}
        </AnimatedList>
      )}

      <Dialog
        open={dialogOpen}
        onOpenChange={(o) => {
          setDialogOpen(o);
          if (!o) setSearchQuery("");
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-hidden sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Ajouter un jeu à la soirée</DialogTitle>
            <DialogDescription>
              {availableGames.length} jeu
              {availableGames.length > 1 ? "x" : ""} disponible
              {availableGames.length > 1 ? "s" : ""} dans ta ludothèque.
            </DialogDescription>
          </DialogHeader>

          {availableGames.length === 0 ? (
            <p className="py-6 text-center text-sm italic text-muted-foreground">
              Tous tes jeux sont déjà proposés.
            </p>
          ) : (
            <>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Rechercher un jeu, un tag..."
                  className="pl-9"
                  autoFocus
                />
              </div>

              {filteredAvailable.length === 0 ? (
                <p className="py-6 text-center text-sm italic text-muted-foreground">
                  Aucun résultat pour « {searchQuery.trim()} ».
                </p>
              ) : (
                <div className="-mx-1 max-h-[50vh] overflow-y-auto px-1">
                  <ul className="divide-y">
                    {filteredAvailable.map((game) => {
                      const duration = formatDuration(
                        game.durationMin,
                        game.durationMax,
                      );
                      return (
                        <li
                          key={game.id}
                          className="flex items-center gap-3 py-3"
                        >
                          {game.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={game.thumbnailUrl ?? game.imageUrl}
                              alt=""
                              loading="lazy"
                              className="size-10 shrink-0 rounded-md object-cover"
                            />
                          ) : (
                            <div className="size-10 shrink-0 rounded-md bg-muted" />
                          )}
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <p className="flex items-center gap-1.5 truncate font-medium">
                              {game.parentGame ? (
                                <Puzzle
                                  className="size-3 shrink-0 text-muted-foreground"
                                  aria-label={`Extension de ${game.parentGame.name}`}
                                />
                              ) : null}
                              <span className="min-w-0 flex-1 truncate">
                                {game.name}
                              </span>
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {game.parentGame ? (
                                <>Extension de {game.parentGame.name} · </>
                              ) : null}
                              {formatPlayers(game.minPlayers, game.maxPlayers)}{" "}
                              joueurs
                              {duration ? ` · ${duration}` : ""}
                            </p>
                            <TagList
                              tags={game.types}
                              max={4}
                              size="sm"
                              className="pt-0.5"
                            />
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
                </div>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
