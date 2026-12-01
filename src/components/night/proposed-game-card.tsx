// Carte d'un jeu proposé — vue invité.
//
// Vignette compacte (boîte entière + titre + tags + meta) avec CTA "Voter
// pour ce jeu" pleine largeur en bas. La boîte est carrée et non rognée,
// comme sur l'étagère : l'ancien bandeau de 96 px de haut coupait les
// boîtes, et un jeu sans image n'avait rien. Clic sur la card (hors bouton vote) ouvre
// un Dialog riche, calqué sur celui de la bibliothèque côté owner :
// image en hero (object-contain + blur background), 4 StatCards
// (joueurs/durée/complexité/âge), tags, description, règles markdown
// si renseignées.
//
// Pourquoi un CTA explicite plutôt qu'un cœur dans le coin ?
//   Le cœur isolé est invisible au premier coup d'œil pour un invité qui
//   ne connaît pas l'app. Un bouton "Voter pour ce jeu" pleine largeur
//   en bas de la card lève toute ambiguïté sur l'action attendue. Voté =
//   bouton vermillon plein + cœur rempli ; non-voté = outline + cœur vide.
//
// Pourquoi pas de note perso, pas de "Voir la fiche", pas de "Éditer" ?
//   Côté invité, on n'expose pas ces affordances owner-only. Le Dialog
//   reste un récap riche pour aider à décider du vote.

"use client";

import { useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Baby,
  BookCheck,
  BookOpen,
  Clock,
  Compass,
  Dices,
  Factory,
  Heart,
  PenLine,
  Puzzle,
  Sparkles,
  TriangleAlert,
  Users,
} from "lucide-react";
import Link from "next/link";
import type { NightGameCard } from "@/server/nights";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MarkdownContent } from "@/components/shared/markdown-content";
import { Mascot } from "@/components/shared/mascot";
import { ComplexityDots } from "@/components/game/complexity-dots";
import { StatCard } from "@/components/game/stat-card";
import { TagBadge } from "@/components/game/tag-badge";
import { TagList } from "@/components/game/tag-list";
import { cn } from "@/lib/utils";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import {
  formatDuration,
  formatPlayers,
  formatPlayersLong,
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

  const duration = formatDuration(game.durationMin, game.durationMax);
  // Seules les extensions possédées sont signalées (pas la wishlist).
  const ownedExtensions = (game.extensions ?? []).filter((e) => !e.wishlist);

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
              <Mascot mood="joie" size={44} />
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
        optimistic.iVoted &&
          "bg-vermillon-500 text-white hover:bg-vermillon-600 dark:bg-vermillon-600 dark:hover:bg-vermillon-700",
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
            ? "bg-white/20 text-white"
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
          size="sm"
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
      {learnHref ? (
        <Link
          href={learnHref}
          onClick={(e) => e.stopPropagation()}
          className="inline-flex min-h-9 items-center gap-1.5 text-sm font-medium underline underline-offset-4"
        >
          <Compass className="size-4" aria-hidden />
          Apprendre le jeu
        </Link>
      ) : rulesHref ? (
        <Link
          href={rulesHref}
          onClick={(e) => e.stopPropagation()}
          className="inline-flex min-h-9 items-center gap-1.5 text-sm font-medium underline underline-offset-4"
        >
          <BookOpen className="size-4" aria-hidden />
          Réviser les règles
        </Link>
      ) : null}
      {fitWarning ? (
        <p className="flex w-full items-start gap-1.5 text-xs font-medium text-mustard-800 dark:text-mustard-300">
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          {fitWarning}
        </p>
      ) : null}
    </div>
  );

  return (
    <>
      {/* La carte n'est PAS un bouton : elle contient le bouton de vote,
          et un bouton dans un bouton égare les lecteurs d'écran. C'est le
          titre qui est le bouton « voir le détail » ; son ::after s'étire
          sur toute la carte pour que le clic n'importe où l'ouvre. Le vote
          passe au-dessus (relative z-10). */}
      <Card
        className={cn(
          "relative h-full cursor-pointer overflow-hidden py-5 transition-all duration-200",
          "hover:-translate-y-0.5 hover:shadow-md",
          "has-[[data-open-detail]:focus-visible]:ring-2 has-[[data-open-detail]:focus-visible]:ring-ring",
          optimistic.iVoted && "ring-2 ring-vermillon-300",
        )}
      >
        <CardHeader className="flex items-start gap-3 px-5">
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
            <CardTitle className="line-clamp-2 text-base">
              <button
                type="button"
                data-open-detail
                onClick={() => setOpen(true)}
                aria-haspopup="dialog"
                className="text-left outline-none after:absolute after:inset-0 after:content-['']"
              >
                {game.parentGame ? (
                  <Puzzle
                    className="mr-1 inline-block size-3.5 -translate-y-px text-muted-foreground"
                    aria-label={`Extension de ${game.parentGame.name}`}
                  />
                ) : null}
                {game.name}
              </button>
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

          {/* CTA vote pleine largeur. stopPropagation pour ne pas ouvrir
              le Dialog au clic. Le titre HTML transmet la raison quand le
              vote est indisponible (soirée verrouillée, etc.). */}
          <div className="relative z-10 space-y-2 pt-1">
            {voteButton}
            {knownBlock}
          </div>
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] gap-4 overflow-y-auto sm:max-w-xl">
          {/* Hero : pattern "image + blur background" pour ne rien rogner
              même si l'image source a un ratio différent du conteneur.
              Identique au Dialog côté owner pour une vraie cohérence. */}
          {(game.imageUrl ?? game.thumbnailUrl) ? (
            <div className="-mx-6 -mt-6 mb-1 relative h-56 w-[calc(100%+3rem)] overflow-hidden rounded-t-xl bg-muted">
              <GameImage
                imageUrl={game.imageUrl}
                thumbnailUrl={game.thumbnailUrl}
                sizes="(min-width: 640px) 576px, 100vw"
                fit="contain"
              />
            </div>
          ) : (
            <div className="-mx-6 -mt-6 mb-1 flex h-56 w-[calc(100%+3rem)] items-center justify-center rounded-t-xl bg-gradient-to-br from-mustard-50 to-mustard-100 text-mustard-700 dark:from-mustard-300/15 dark:to-mustard-300/5 dark:text-mustard-300">
              <Dices className="size-16 opacity-60" />
            </div>
          )}

          <DialogHeader className="space-y-2">
            <DialogTitle className="text-2xl leading-tight">
              {game.name}
            </DialogTitle>
            {game.parentGame ? (
              <p className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                <Puzzle className="size-3.5" />
                Extension de{" "}
                <span className="font-medium text-foreground">
                  {game.parentGame.name}
                </span>
              </p>
            ) : null}
            {ownedExtensions.length > 0 ? (
              <p className="inline-flex items-start gap-1.5 text-sm text-muted-foreground">
                <Puzzle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                <span>
                  Extension{ownedExtensions.length > 1 ? "s" : ""} dispo :{" "}
                  {ownedExtensions.map((e) => e.name).join(", ")}
                </span>
              </p>
            ) : null}
            {game.playerAid?.shareCode ? (
              <a
                href={`/aide/${game.playerAid.shareCode}`}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
              >
                <BookOpen className="size-3.5" aria-hidden />
                Aide de jeu (règles rapides)
              </a>
            ) : null}
            {proposedBy ? (
              <p className="inline-flex items-center gap-1.5 text-sm text-sapin-700 dark:text-sapin-300">
                <Sparkles className="size-3.5" />
                {isMyProposal
                  ? "Tu as proposé ce jeu"
                  : `Proposé par ${proposedBy.name}`}
              </p>
            ) : null}
            {game.publisher || game.designer ? (
              <p className="inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                {game.designer ? <span>par {game.designer}</span> : null}
                {game.publisher ? (
                  <span className="inline-flex items-center gap-1">
                    <Factory className="size-3.5" />
                    {game.publisher}
                  </span>
                ) : null}
              </p>
            ) : null}
          </DialogHeader>

          {/* Tags */}
          {game.types.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {game.types.map((t) => (
                <TagBadge key={t.id} tag={t} size="sm" />
              ))}
            </div>
          ) : null}

          {/* Stats cards : grille 2×2, même layout que le Dialog owner */}
          <div className="grid grid-cols-2 gap-3">
            <StatCard
              icon={Users}
              label="Joueurs"
              value={formatPlayersLong(game.minPlayers, game.maxPlayers)}
              accent="bg-mustard-100 text-mustard-700 dark:bg-mustard-300/15 dark:text-mustard-300"
            />
            <StatCard
              icon={Clock}
              label="Durée"
              value={duration ?? "—"}
              accent="bg-ardoise-100 text-ardoise-700 dark:bg-ardoise-300/15 dark:text-ardoise-300"
            />
            <StatCard
              icon={PenLine}
              label="Complexité"
              value={
                game.complexity != null ? (
                  <span className="inline-flex items-center gap-1.5">
                    <ComplexityDots value={game.complexity} />
                    <span className="text-xs text-muted-foreground">
                      {game.complexity.toFixed(1)}
                    </span>
                  </span>
                ) : (
                  "—"
                )
              }
              accent="bg-prune-100 text-prune-700 dark:bg-prune-300/15 dark:text-prune-300"
            />
            <StatCard
              icon={Baby}
              label="Âge"
              value={game.minAge != null ? `${game.minAge}+` : "—"}
              accent="bg-sapin-100 text-sapin-700 dark:bg-sapin-300/15 dark:text-sapin-300"
            />
          </div>

          {/* Description */}
          {game.description ? (
            <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">
              {game.description}
            </p>
          ) : (
            <p className="text-sm italic text-muted-foreground">
              Aucune description disponible.
            </p>
          )}

          {/* Règles (markdown) — affichées seulement si renseignées par
              l'owner. Dialog scrollable, donc pas de troncature. */}
          {game.rules ? (
            <div className="space-y-2 rounded-lg border bg-muted/30 p-3">
              <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                <BookOpen className="size-3.5" />
                Règles
              </p>
              <MarkdownContent value={game.rules} />
            </div>
          ) : null}

          {/* CTA vote en footer, même bouton qu'en bas de card pour
              cohérence visuelle et tactile. */}
          <div className="space-y-2 border-t pt-3">
            {voteButton}
            {knownBlock}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
