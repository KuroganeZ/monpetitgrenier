// Page détail d'une soirée côté propriétaire.
//
// Organisée en phases (parcours produit, pas empilement) :
//   Soirée à venir : 1 · Inviter (lien, relance) → 2 · Suivre (réponses)
//                    → 3 · Préparer (reco + jeux proposés)
//   Soirée passée  : Souvenir (notes) → Parties jouées (scores) → Participants
// La recommandation n'est affichée que sur une soirée à venir (après coup,
// c'est du bruit).

import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Edit,
  Eye,
  GlassWater,
  MapPin,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { auth } from "@/auth";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CloneNightDialog } from "@/components/night/clone-night-dialog";
import { CopyRecapButton } from "@/components/night/copy-recap-button";
import { RenameParticipantButton } from "@/components/night/rename-participant-button";
import { DeleteNightDialog } from "@/components/night/delete-night-dialog";
import { LivePoller } from "@/components/night/live-poller";
import { NightRecapEditor } from "@/components/night/night-recap-editor";
import { OwnerNightGames } from "@/components/night/owner-night-games";
import { RecommendationCard } from "@/components/night/recommendation-card";
import { RsvpBadge } from "@/components/night/rsvp-badge";
import { ShareLink } from "@/components/night/share-link";
import { formatNightDate, formatRelativeTime } from "@/lib/format-date";
import { hasNightStarted, isNightOver } from "@/lib/night-window";
import { computeRecommendation } from "@/lib/recommendation";
import { getNightForOwner, listGamesNotInNight } from "@/server/nights";
import { getRecommendationContext } from "@/server/recommendation-context";
import {
  cloneNightAction,
  deleteNightAction,
  proposeGameAction,
  renameParticipantAction,
  setNightGamePlayedAction,
  setNightGameScoreAction,
  setNightRecapAction,
  unproposeGameAction,
} from "./actions";

type Props = {
  params: Promise<{ id: string }>;
};

/** Titre de section avec numéro de phase (soirées à venir uniquement). */
function PhaseTitle({
  step,
  label,
  detail,
}: {
  step: number | null;
  label: React.ReactNode;
  detail?: React.ReactNode;
}) {
  return (
    <h2 className="flex flex-wrap items-center gap-2 text-sm font-medium uppercase tracking-wide text-muted-foreground">
      {step != null ? (
        <span className="flex size-5 items-center justify-center rounded-full bg-mustard-600 text-xs font-semibold text-white">
          {step}
        </span>
      ) : null}
      {label}
      {detail}
    </h2>
  );
}

export default async function OwnerNightDetailPage({ params }: Props) {
  const { id } = await params;
  // Parallélisé : night.id === id, donc listGamesNotInNight(id) n'a pas
  // besoin d'attendre la résolution de night. Auth() aussi en parallèle.
  const [night, availableGames, session, recoContext] = await Promise.all([
    getNightForOwner(id),
    listGamesNotInNight(id),
    auth(),
    getRecommendationContext(),
  ]);
  if (!night) notFound();

  if (night.ownerId !== session?.user?.id) {
    // Ne devrait pas arriver au MVP (un seul user), mais defense in depth.
    notFound();
  }
  // Server Component : rendu ponctuel par requête, pas de re-render
  // réactif comme côté client. Lire l'heure ici est donc correct.
  // Deux notions distinctes, cf. src/lib/night-window.ts :
  //   hasStarted → débloque la saisie de ce qui s'est passé (« Marquer
  //                joué », « Noter la partie »), bascule à l'heure pile.
  //   isOver     → coupe le polling live, 8 h plus tard. Tant que la
  //                soirée dure, les votes des invités doivent arriver.
  const now = new Date();
  const hasStarted = hasNightStarted(night.date, now);
  const isOver = isNightOver(night.date, now);
  const yesCount = night.participants.filter((p) => p.rsvp === "YES").length;
  const maybeCount = night.participants.filter(
    (p) => p.rsvp === "MAYBE",
  ).length;

  const recommendation = computeRecommendation({
    games: night.nightGames.map((ng) => ({
      nightGameId: ng.id,
      gameId: ng.game.id,
      name: ng.game.name,
      minPlayers: ng.game.minPlayers,
      maxPlayers: ng.game.maxPlayers,
      complexity: ng.game.complexity,
      durationMin: ng.game.durationMin,
      durationMax: ng.game.durationMax,
      voteCount: ng.votes.length,
      isRecentlyPlayed: recoContext.recentlyPlayedGameIds.has(ng.game.id),
      neverPlayed: !recoContext.playedAtLeastOnceIds.has(ng.game.id),
    })),
    participants: night.participants.map((p) => ({ rsvp: p.rsvp })),
  });

  // Sections nommées, composées dans un ordre différent selon la phase de
  // vie de la soirée (à venir = parcours d'organisation, passée = souvenir).
  const shareSection = (
    <section key="share" className="space-y-2">
      <PhaseTitle step={hasStarted ? null : 1} label="Inviter" />
      <ShareLink
        shareCode={night.shareCode}
        title={night.title}
        date={night.date}
        location={night.location}
      />
      {/* Relance assistée : récap (présents / sans réponse / lien) prêt à
          coller dans le groupe WhatsApp — seule "notification" de l'app. */}
      {!hasStarted && night.participants.length > 0 ? (
        <CopyRecapButton
          title={night.title}
          dateText={formatNightDate(night.date)}
          location={night.location}
          yes={night.participants.filter((p) => p.rsvp === "YES").map((p) => p.name)}
          maybe={night.participants.filter((p) => p.rsvp === "MAYBE").map((p) => p.name)}
          no={night.participants.filter((p) => p.rsvp === "NO").map((p) => p.name)}
          pending={night.participants.filter((p) => p.rsvp === null).map((p) => p.name)}
          shareCode={night.shareCode}
        />
      ) : null}
      {/* Métrique d'engagement : nombre d'ouvertures du lien (owner et
          refreshes inclus) — répond à "est-ce que les invités cliquent ?". */}
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Eye className="size-3.5" />
        Lien ouvert {night.linkOpenedCount} fois
      </p>
    </section>
  );

  const participantsSection = (
    <section key="participants" className="space-y-3">
      <PhaseTitle
        step={hasStarted ? null : 2}
        label={
          <span className="inline-flex items-center gap-2">
            <Users className="size-4" />
            {hasStarted ? "Participants" : "Suivre les réponses"} (
            {night.participants.length})
          </span>
        }
        detail={
          night.participants.length > 0 ? (
            <span className="text-xs font-normal normal-case tracking-normal text-muted-foreground">
              · {yesCount} oui · {maybeCount} peut-être
            </span>
          ) : undefined
        }
      />
      {night.participants.length === 0 ? (
        <Card className="py-6">
          <CardContent className="px-5 text-center text-sm italic text-muted-foreground">
            Personne n&apos;a encore rejoint la soirée. Partage le lien
            d&apos;invitation !
          </CardContent>
        </Card>
      ) : (
        <ul className="divide-y rounded-lg bg-card shadow-xs">
          {night.participants.map((p) => {
            const hasContrib = p.foodContribution || p.drinkContribution;
            return (
              <li key={p.id} className="space-y-1.5 px-4 py-3">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    {p.name}
                    <RenameParticipantButton
                      currentName={p.name}
                      action={renameParticipantAction.bind(null, night.id, p.id)}
                    />
                  </span>
                  <RsvpBadge rsvp={p.rsvp} />
                  {p.lastSeenAt ? (
                    <span className="text-xs text-muted-foreground">
                      · {formatRelativeTime(p.lastSeenAt)}
                    </span>
                  ) : null}
                  {p.alternativeDate ? (
                    <span className="ml-auto text-xs text-muted-foreground">
                      propose :{" "}
                      <span className="capitalize">
                        {formatNightDate(p.alternativeDate)}
                      </span>
                    </span>
                  ) : null}
                </div>
                {hasContrib ? (
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    {p.foodContribution ? (
                      <span className="inline-flex items-center gap-1">
                        <UtensilsCrossed className="size-3" />
                        {p.foodContribution}
                      </span>
                    ) : null}
                    {p.drinkContribution ? (
                      <span className="inline-flex items-center gap-1">
                        <GlassWater className="size-3" />
                        {p.drinkContribution}
                      </span>
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );

  const prepareSection = (
    <section key="prepare" className="space-y-3">
      {!hasStarted ? (
        <>
          <PhaseTitle step={3} label="Préparer — quel jeu sortir ?" />
          {/* Shortlist calculée sur les réponses réelles (oui / peut-être) :
              elle s'ajuste automatiquement à mesure que les RSVP tombent. */}
          <RecommendationCard recommendation={recommendation} />
        </>
      ) : (
        <PhaseTitle step={null} label="Parties jouées" />
      )}
      <OwnerNightGames
        nightId={night.id}
        nightGames={night.nightGames}
        availableGames={availableGames}
        hasStarted={hasStarted}
        eligibleWinners={night.participants
          .filter((p) => p.rsvp === "YES" || p.rsvp === "MAYBE")
          .map((p) => ({ id: p.id, name: p.name }))}
        proposeAction={proposeGameAction}
        unproposeAction={unproposeGameAction}
        setPlayedAction={setNightGamePlayedAction}
        setScoreAction={setNightGameScoreAction}
      />
    </section>
  );

  const recapSection = hasStarted ? (
    <section key="recap" className="space-y-3">
      <PhaseTitle step={null} label="Notes de soirée" />
      <NightRecapEditor
        nightId={night.id}
        initial={night.recap ?? ""}
        action={setNightRecapAction}
      />
    </section>
  ) : null;

  return (
    <div className="flex flex-col gap-8 py-4 lg:py-6">
      {/* Polling live des RSVP / votes / participants — pause quand l'onglet
          est en arrière-plan, et inactif une fois la soirée terminée. On
          poll PENDANT la soirée : c'est là que les votes tombent. */}
      {!isOver ? <LivePoller shareCode={night.shareCode} /> : null}

      <Link
        href="/nights"
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Retour aux soirées
      </Link>

      {/* Header */}
      <header className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <h1 className="text-title font-semibold tracking-tight">
              {night.title}
            </h1>
            {hasStarted ? (
              <Badge variant="outline" className="font-normal">
                Passée
              </Badge>
            ) : (
              <Badge variant="secondary" className="font-normal">
                À venir
              </Badge>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <CloneNightDialog
              sourceNightId={night.id}
              sourceTitle={night.title}
              sourceDate={night.date}
              action={cloneNightAction}
            />
            <Link
              href={`/nights/${night.id}/edit`}
              className={buttonVariants({
                variant: "outline",
                size: "default",
              })}
            >
              <Edit />
              Éditer
            </Link>
            <DeleteNightDialog
              nightId={night.id}
              nightTitle={night.title}
              action={deleteNightAction}
            />
          </div>
        </div>
        <div className="space-y-1 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <Calendar className="size-4 shrink-0" />
            <span className="capitalize">{formatNightDate(night.date)}</span>
          </div>
          {night.location ? (
            <div className="flex items-center gap-2">
              <MapPin className="size-4 shrink-0" />
              <span>{night.location}</span>
            </div>
          ) : null}
        </div>
        {night.description ? (
          <p className="text-sm">{night.description}</p>
        ) : null}
      </header>

      {hasStarted
        ? [recapSection, prepareSection, participantsSection, shareSection]
        : [shareSection, participantsSection, prepareSection]}
    </div>
  );
}
