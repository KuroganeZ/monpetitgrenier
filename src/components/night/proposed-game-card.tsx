// Carte invitée : consulter une vraie fiche du jeu ou les règles et voter
// sont trois intentions distinctes. Ni la lecture ni le changement de
// page ne déclenche une mutation de vote.
"use client";

import { useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  BookCheck,
  Clock,
  Heart,
  Puzzle,
  Sparkles,
  TriangleAlert,
  Users,
} from "lucide-react";
import Link from "next/link";
import { GuestGameLinks, GuestLearnLink } from "@/components/night/guest-game-links";
import type { NightGameCard } from "@/server/nights";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Mascot } from "@/components/shared/mascot";
import { ComplexityDots } from "@/components/game/complexity-dots";
import { TagList } from "@/components/game/tag-list";
import { cn } from "@/lib/utils";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import {
  formatDuration,
  formatPlayers,
} from "@/lib/format-game";

type ToggleResult = { ok: true; voted: boolean } | { ok: false; error: string };
type KnownResult = { ok: true; known: boolean } | { ok: false; error: string };

type Props = {
  // Forme dérivée de la requête serveur, pas le modèle Game complet :
  // ce composant est client, ses props partent au navigateur.
  game: NightGameCard;
  nightGameId: string;
  shareCode: string;
  voteCount: number;
  iVoted: boolean;
  isSelected?: boolean;
  canVote: boolean;
  cannotVoteReason?: string;
  /**
   * Si non-null : ce NightGame a été proposé par un invité (pas l'owner).
   * Affiché en badge "Proposé par X" pour donner crédit et contexte.
   */
  proposedBy: { id: string; name: string } | null;
  /**
   * Vrai si c'est l'invité courant qui a proposé ce jeu (= il peut le
   * retirer). On utilise un booléen plutôt qu'une comparaison d'ID
   * dans le composant pour rester côté page la logique d'identité.
   */
  isMyProposal: boolean;
  toggleVoteAction: (
    shareCode: string,
    nightGameId: string,
  ) => Promise<ToggleResult>;
  /** « Qui connaît déjà ? » : les AUTRES invités qui connaissent les règles. */
  othersWhoKnow: string[];
  /** L'invité courant fait partie de knownBy. */
  iKnow: boolean;
  /** Faux une fois la soirée terminée. */
  canSayKnown: boolean;
  toggleKnownAction: (
    shareCode: string,
    nightGameId: string,
  ) => Promise<KnownResult>;
  /** Pourquoi ce jeu ne se jouera pas au nombre de présents, ou null. */
  fitWarning: string | null;
  /** Où réviser ses règles (aide, vidéo, livret), s'il y a de quoi. */
  rulesHref: string | null;
  /**
   * Le jeu a un guide des règles : son chemin d'apprentissage. Le lien
   * devient « Apprendre le jeu » et y mène tout droit.
   */
  learnHref?: string | null;
};

export function ProposedGameCard({
  game,
  nightGameId,
  shareCode,
  voteCount,
  iVoted,
  isSelected = false,
  canVote,
  cannotVoteReason,
  proposedBy,
  isMyProposal,
  toggleVoteAction,
  othersWhoKnow,
  iKnow,
  canSayKnown,
  toggleKnownAction,
  fitWarning,
  rulesHref,
  learnHref = null,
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

  // Nombre de votes donnés depuis l'ouverture de la page. Sert de clé au
  // cœur : changer la clé remonte l'icône et rejoue « pop ». Un compteur
  // local plutôt que iVoted, pour que le cœur ne rebondisse pas au
  // chargement (votes déjà enregistrés) ni quand on retire son vote.
  const [heartBeats, setHeartBeats] = useState(0);

  // « Je connais les règles » : même principe optimiste que le vote.
  const [knownPending, startKnown] = useTransition();
  const [optimisticKnown, applyKnown] = useOptimistic(
    iKnow,
    (_current, next: boolean) => next,
  );

  function handleKnown() {
    startKnown(async () => {
      applyKnown(!optimisticKnown);
      const result = await toggleKnownAction(shareCode, nightGameId);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      router.refresh();
    });
  }

  // La liste suit le bouton sans attendre le serveur : « toi » d'abord.
  const knownNames = [...(optimisticKnown ? ["toi"] : []), ...othersWhoKnow];

  const detailHref = `/n/${shareCode}/jeux/${game.id}`;
  const duration = formatDuration(game.durationMin, game.durationMax);
  const ownedExtensions = (game.extensions ?? []);

  function handleToggle() {
    if (!canVote) {
      if (cannotVoteReason) toast.message(cannotVoteReason);
      return;
    }
    // Hors de la transition : une mise à jour faite dedans n'apparaîtrait
    // qu'au retour du serveur, le rebond arriverait en retard.
    if (!optimistic.iVoted) setHeartBeats((n) => n + 1);
    startTransition(async () => {
      applyOptimistic(!optimistic.iVoted);
      const result = await toggleVoteAction(shareCode, nightGameId);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      // Griotte confirme le vote (pas son retrait) dans un bandeau.
      if (result.voted) {
        toast.custom(
          () => (
            <div className="flex w-[min(22rem,calc(100vw-2rem))] items-center gap-3 rounded-2xl bg-sapin-700 py-2 pr-4 pl-2 text-white shadow-lg">
              <Mascot state="accueillir" size={44} />
              <p className="text-sm leading-snug">
                <strong>C&apos;est noté !</strong> Ton vote pour {game.name}{" "}
                compte.
              </p>
            </div>
          ),
          { duration: 2400 },
        );
      }
      router.refresh();
    });
  }

  // Bouton CTA pleine largeur, partagé entre la card et le Dialog.
  // - non-voté : variant outline, cœur vide
  // - voté    : fond vermillon plein, cœur rempli, libellé inversé
  // Le compteur de votes est intégré dans une pastille à droite.
  const voteButton = (
    <Button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        handleToggle();
      }}
      disabled={isPending || !canVote}
      variant={optimistic.iVoted ? "default" : "outline"}
      aria-pressed={optimistic.iVoted}
      title={!canVote ? cannotVoteReason : undefined}
      className={cn(
        "w-full justify-center gap-2",
        optimistic.iVoted && "border-teal bg-teal/10 text-teal shadow-none hover:bg-teal/20",
      )}
    >
      <Heart
        key={heartBeats}
        className={cn(
          "size-4 transition",
          heartBeats > 0 && "animate-pop",
          optimistic.iVoted && "fill-current",
        )}
      />
      <span>{optimistic.iVoted ? "Voté" : "Voter pour ce jeu"}</span>
      <span
        key={`n-${heartBeats}`}
        className={cn(
          "ml-1 inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-xs font-medium",
          heartBeats > 0 && "animate-bump",
          optimistic.iVoted
            ? "bg-teal/15 text-teal"
            : "bg-muted text-muted-foreground",
        )}
      >
        {optimistic.voteCount}
      </span>
    </Button>
  );

  // « Je connais les règles » : un bouton discret sous le vote (ce n'est
  // pas un choix de jeu, juste un coup de main pour l'hôte), puis qui
  // connaît déjà. Pressé = coche sapin, comme une case remplie.
  const knownBlock = (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {canSayKnown ? (
        <Button
          type="button"
          variant="ghost"
          size="default"
          onClick={(e) => {
            e.stopPropagation();
            handleKnown();
          }}
          disabled={knownPending}
          aria-pressed={optimisticKnown}
          className={cn(
            "gap-1.5",
            optimisticKnown
              ? "bg-sapin-50 text-sapin-700 hover:bg-sapin-100 dark:bg-sapin-300/15 dark:text-sapin-300 dark:hover:bg-sapin-300/25"
              : "text-muted-foreground",
          )}
        >
          <BookCheck className="size-4" aria-hidden />
          Je connais les règles
        </Button>
      ) : null}
      {knownNames.length > 0 ? (
        <p className="text-xs text-muted-foreground">
          Connu de {knownNames.join(", ")}
        </p>
      ) : null}
      {learnHref ? <GuestLearnLink href={learnHref} /> : null}
      {fitWarning ? (
        <p className="flex w-full items-start gap-1.5 text-xs font-medium text-mustard-800 dark:text-mustard-300">
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {fitWarning}
        </p>
      ) : null}
    </div>
  );

  return (
      <Card data-guest-proposal={game.id}
        className={cn("min-w-0 gap-3 rounded-xl border py-4",
          optimistic.iVoted && "border-teal/60")}>
        <CardHeader className="flex items-start gap-3 px-3 sm:px-4">
          <div className="relative aspect-square w-16 shrink-0 overflow-hidden rounded-md bg-muted shadow-box ring-1 ring-foreground/10">
            {(game.imageUrl ?? game.thumbnailUrl) ? (
              <GameImage
                imageUrl={game.imageUrl}
                thumbnailUrl={game.thumbnailUrl}
                sizes="64px"
                fit="contain"
              />
            ) : (
              <GamePlaceholder
                name={game.name}
                size="sm"
                className="size-full"
              />
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            {/* line-clamp-2 + Puzzle inline dans le flow du texte : permet
                d'afficher des titres longs sur 2 lignes max avec ellipsis,
                plus robuste qu'un truncate flex. */}
            <CardTitle className="text-base">
              <Link href={detailHref} className="inline-flex min-h-11 items-center font-semibold break-words underline underline-offset-4">
                {game.parentGame ? <Puzzle className="mr-1 inline-block size-3.5 text-muted-foreground" aria-label={`Extension de ${game.parentGame.name}`} /> : null}
                <span className="min-w-0 break-words">{game.name}</span>
              </Link>
            </CardTitle>
            {game.parentGame ? (
              <p className="truncate text-xs text-muted-foreground">
                Extension de {game.parentGame.name}
              </p>
            ) : null}
            {/* Badge "Proposé par X" pour les jeux suggérés par un invité.
                Couleur émeraude pour distinguer (jeux owner = neutre). */}
            {proposedBy ? (
              <p className="inline-flex items-center gap-1 text-xs text-sapin-700 dark:text-sapin-300">
                <Sparkles className="size-3" />
                {isMyProposal
                  ? "Tu as proposé ce jeu"
                  : `Proposé par ${proposedBy.name}`}
              </p>
            ) : null}
            <TagList tags={game.types} max={4} size="sm" />
            {isSelected ? <Badge variant="secondary" className="border border-teal/50 text-teal">Retenu</Badge> : null}
          </div>
        </CardHeader>

        <CardContent className="space-y-3 px-3 sm:px-4">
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
            {ownedExtensions.length > 0 ? (
              <Badge variant="extension">
                <Puzzle aria-hidden />
                {ownedExtensions.length} extension
                {ownedExtensions.length > 1 ? "s" : ""}
              </Badge>
            ) : null}
            {game.complexity != null ? (
              <ComplexityDots value={game.complexity} className="ml-auto" />
            ) : null}
          </div>

          <GuestGameLinks detailHref={detailHref} rulesHref={rulesHref} gameName={game.name} />
          <div className="space-y-2 border-t pt-3">
            {voteButton}
            {knownBlock}
          </div>
        </CardContent>
      </Card>

  );
}
