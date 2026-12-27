// Côté propriétaire : les jeux retenus, proposés et réellement joués sont
// des sections distinctes. Les mêmes actions serveur et le même formulaire
// de score restent utilisés ; une sélection ne crée jamais de partie.

"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { NightGame } from "@prisma/client";
import type { AvailableGame, NightGameCard } from "@/server/nights";
import {
  BookCheck,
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
  chosenProposalId: string | null;
  suggestedProposalId: string | null;
  canChoose: boolean;
  choiceAssessment?: ReactNode;
  chooseAction: (input: { nightId: string; expected: string | null; proposalId: string | null }) => Promise<ActionResult>;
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
  chosenProposalId,
  suggestedProposalId,
  canChoose,
  choiceAssessment,
  chooseAction,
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

  const [choosing, startChoice] = useTransition();
  const [choiceError, setChoiceError] = useState("");
  function handleChoice(proposalId: string | null) {
    setChoiceError("");
    startChoice(async () => {
      try {
        const result = await chooseAction({ nightId, expected: chosenProposalId, proposalId });
        if (!result.ok) setChoiceError(result.error);
        else toast.success(proposalId ? "Jeu retenu au programme" : "Choix retiré");
        router.refresh();
      } catch {
        setChoiceError("Impossible de confirmer le choix. Actualise la soirée pour le vérifier.");
      }
    });
  }

  const totalVotes = nightGames.reduce((sum, ng) => sum + ng.votes.length, 0);
  const totalDuration = estimateTotalDuration(nightGames.map((ng) => ng.game));
  const played = nightGames.filter(ng => ng.wasPlayed);
  const proposed = nightGames.filter(ng => !ng.wasPlayed);
  const selected = proposed.find(ng => ng.id === chosenProposalId);
  const others = proposed.filter(ng => ng.id !== selected?.id);

  function gameRow(ng: NightGameWithVotes) {
    const duration = formatDuration(ng.game.durationMin, ng.game.durationMax);
    const chosen = ng.id === chosenProposalId;
    const owned = ng.game.extensions ?? [];
    return (
      <li key={ng.id} data-night-game-row={ng.id} className="space-y-3 px-3 py-4 sm:px-4">
        <div className="flex min-w-0 items-start gap-3">
          <div className="relative aspect-square w-14 shrink-0 overflow-hidden rounded-md bg-muted ring-1 ring-foreground/10 sm:w-16">
            {(ng.game.imageUrl ?? ng.game.thumbnailUrl) ? (
              <GameImage imageUrl={ng.game.imageUrl} thumbnailUrl={ng.game.thumbnailUrl} sizes="64px" fit="contain" />
            ) : (
              <GamePlaceholder name={ng.game.name} size="sm" className="size-full" />
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <Link href={`/library/${ng.game.id}`} className="block min-h-11 w-fit font-semibold leading-snug break-words hover:underline">
              {ng.game.parentGame ? <Puzzle className="mr-1 inline-block size-3.5 text-muted-foreground" aria-label={`Extension de ${ng.game.parentGame.name}`} /> : null}
              {ng.game.name}
            </Link>
            {ng.game.parentGame ? <p className="text-xs text-muted-foreground">Extension de {ng.game.parentGame.name}</p> : null}
            {ng.proposedByParticipant ? (
              <p className="flex flex-wrap items-center gap-1 text-xs text-teal">
                <Sparkles className="size-3" aria-hidden /> Proposé par {ng.proposedByParticipant.name}
              </p>
            ) : null}
            {owned.length > 0 ? (
              <p className="text-xs text-muted-foreground">
                Extension{owned.length > 1 ? "s" : ""} dispo : {owned.map(e => e.name).join(", ")}
              </p>
            ) : null}
            <TagList tags={ng.game.types} max={4} size="sm" />
          </div>
          <button type="button" onClick={() => handleRemove(ng.id, ng.game.name)}
            disabled={pendingId === ng.id || choosing}
            aria-label={`Retirer ${ng.game.name} de la soirée`} title="Retirer de la soirée"
            className="flex size-11 shrink-0 items-center justify-center rounded-lg border text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50">
            {pendingId === ng.id ? <Loader2 className="size-4 animate-spin" /> : <X className="size-4" aria-hidden />}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="secondary" className="gap-1 font-normal"><Users className="size-3" aria-hidden />{formatPlayers(ng.game.minPlayers, ng.game.maxPlayers)}</Badge>
          {duration ? <Badge variant="secondary" className="gap-1 font-normal"><Clock className="size-3" aria-hidden />{duration}</Badge> : null}
          <Badge variant="secondary" className="gap-1 font-normal text-primary">
            <Heart className="size-3" aria-hidden />{ng.votes.length} vote{ng.votes.length === 1 ? "" : "s"}
          </Badge>
          {ng.game.complexity != null ? <ComplexityDots value={ng.game.complexity} /> : null}
          {chosen ? <Badge variant="secondary" className="border border-teal/50 text-teal"><Check aria-hidden className="size-3" />Retenu</Badge> : null}
          {ng.wasPlayed ? <Badge variant="secondary" className="text-teal"><Check aria-hidden className="size-3" />Joué</Badge> : null}
        </div>

        {ng.knownBy.length > 0 ? (
          <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <BookCheck className="mt-px size-3.5 shrink-0 text-teal" aria-hidden />
            <span>Connu de {ng.knownBy.map(k => k.participant.name).join(", ")}</span>
          </p>
        ) : null}
        {chosen && !ng.wasPlayed ? choiceAssessment : null}
        <div className="flex flex-wrap items-center gap-2">
          {canChoose && (
            chosen
              ? <Button type="button" variant="outline" disabled={choosing || pendingId !== null} onClick={() => handleChoice(null)}>Retirer le choix</Button>
              : <Button type="button" variant="outline" disabled={choosing || pendingId !== null} aria-label={`Retenir ${ng.game.name}`} onClick={() => handleChoice(ng.id)}>
                  Retenir{ng.id === suggestedProposalId ? " (conseillé)" : ""}
                </Button>
          )}
          {hasStarted ? (
            <Button type="button" variant={ng.wasPlayed ? "secondary" : "outline"}
              onClick={() => handleTogglePlayed(ng.id, ng.wasPlayed)} disabled={pendingId === ng.id}
              className={cn("min-h-11", ng.wasPlayed && "border border-teal/50 text-teal")}>
              {pendingId === ng.id ? <Loader2 className="animate-spin" /> : ng.wasPlayed ? <Check /> : <Circle />}
              {ng.wasPlayed ? "Joué" : "Marquer joué"}
            </Button>
          ) : null}
          {chosen && <Link href={`/library/${ng.game.id}?onglet=regles`} className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline underline-offset-4">Ouvrir les règles</Link>}
        </div>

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
              playerScores: Object.fromEntries(ng.playerScores.map(s => [s.participantId, String(s.score)])),
            }}
            hasExistingScore={ng.winnerParticipantId != null || ng.rating != null || ng.playNote != null || ng.playerScores.length > 0}
            summary={buildScoreSummary(ng)}
            action={setScoreAction}
          />
        ) : null}
      </li>
    );
  }

  return (
    <>
      {hasStarted || played.length > 0 ? (
        <section aria-label="Parties jouées" className="space-y-3 rounded-xl border bg-card p-4 sm:p-5">
          <div>
            <p className="text-xs font-semibold tracking-wider uppercase text-muted-foreground">Résultats</p>
            <h2 className="text-xl font-heading font-bold">Parties jouées ({played.length})</h2>
          </div>
          {played.length > 0 ? <ul className="divide-y rounded-lg border">{played.map(gameRow)}</ul> :
            <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">Pas encore de résultats. Le programme ne compte pas comme partie jouée.</p>}
        </section>
      ) : null}

      <section aria-label={hasStarted ? "Programme prévu" : "Au programme"} className="space-y-4 rounded-xl border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{hasStarted ? "Prévu" : "Préparer"}</p>
            <h2 className="text-xl font-heading font-bold">{hasStarted ? "Programme prévu" : "Au programme"}</h2>
            <p className="text-sm text-muted-foreground">
              {nightGames.length} jeu{nightGames.length === 1 ? "" : "x"} proposé{nightGames.length === 1 ? "" : "s"}
              {totalVotes > 0 ? ` · ${totalVotes} vote${totalVotes === 1 ? "" : "s"}` : ""}
              {totalDuration != null ? ` · ~${formatMinutesAsDuration(totalDuration)} si vous jouez à tout` : ""}
            </p>
          </div>
          <Button type="button" onClick={() => setDialogOpen(true)} disabled={availableGames.length === 0} variant="outline">
            <Plus aria-hidden /> Ajouter un jeu
          </Button>
        </div>
        {choiceError ? <p role="alert" className="text-sm text-destructive">{choiceError}</p> : null}
        {canChoose && nightGames.length > 0 ? <p className="text-sm text-muted-foreground">Le jeu retenu apparaît dans l’invitation ; les votes restent ouverts.</p> : null}
        {nightGames.length === 0 ? (
          <EmptyState icon={Gamepad2} mascot="reflexion" title="Aucun jeu proposé"
            description="Propose des jeux depuis ta ludothèque pour que les invités puissent voter." />
        ) : (
          <>
            {hasStarted && played.length > 0 ? (
              <p className="text-sm text-muted-foreground">
                Déjà joués, dans les résultats ci-dessus : {played.map(ng => ng.game.name + (ng.id === chosenProposalId ? " (retenu)" : "")).join(" · ")}.
              </p>
            ) : null}
            {selected ? (
              <section aria-label="Jeu retenu" className="rounded-lg border border-teal/50 bg-ticket/45">
                <h3 className="px-3 pt-3 text-xs font-semibold uppercase tracking-wider text-teal">
                  Jeu retenu · visible par les invités
                </h3>
                <ul>{gameRow(selected)}</ul>
              </section>
            ) : null}
            {others.length > 0 ? (
              <section aria-label={selected ? "Autres propositions" : "Jeux proposés"} className="space-y-2">
                <h3 className="font-semibold">{selected ? "Autres propositions" : hasStarted ? "Encore non joués" : "Jeux proposés"}</h3>
                <ul className="divide-y rounded-lg border">{others.map(gameRow)}</ul>
              </section>
            ) : null}
          </>
        )}
      </section>
      {!hasStarted && played.length === 0 ? (
        <section aria-label="Parties jouées" className="space-y-2 rounded-xl border bg-card p-4">
          <h2 className="text-xl font-heading font-bold">Parties jouées</h2>
          <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">Pas encore de résultats. Le programme ne compte pas comme partie jouée.</p>
        </section>
      ) : null}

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
