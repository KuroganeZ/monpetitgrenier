// Page détail d'une soirée côté propriétaire.
//
// Organisée en phases (parcours produit, pas empilement) :
//   Soirée à venir : 1 · Inviter (lien, relance) → 2 · Suivre (réponses)
//                    → 3 · Préparer (reco + jeux proposés)
//   Soirée passée  : Souvenir (notes) → Parties jouées (scores) → Participants
// La recommandation n'est affichée que sur une soirée à venir (après coup,
// c'est du bruit).

import { getGameById } from "@/server/games";
import { RecapPrompt } from "@/components/night/recap-prompt";
import { needsRecap } from "@/lib/night-recap";
import { SouvenirButton } from "@/components/night/souvenir-button";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Eye,
  GlassWater,
  MapPin,
  TriangleAlert,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { auth } from "@/auth";
import { Card, CardContent } from "@/components/ui/card";
import { CopyRecapButton } from "@/components/night/copy-recap-button";
import { RenameParticipantButton } from "@/components/night/rename-participant-button";
import { assessChoice } from "@/lib/night-choice";
import { NightChoice } from "@/components/night/night-choice";
import { LivePoller } from "@/components/night/live-poller";
import { PullToRefresh } from "@/components/night/pull-to-refresh";
import { NightActionsMenu } from "@/components/night/night-actions-menu";
import { NightRecapEditor } from "@/components/night/night-recap-editor";
import { OwnerNightGames } from "@/components/night/owner-night-games";
import { RecommendationCard } from "@/components/night/recommendation-card";
import { RecommendationReveal } from "@/components/night/recommendation-reveal";
import { RsvpBadge } from "@/components/night/rsvp-badge";
import { ShareLink } from "@/components/night/share-link";
import {
  formatNightDate,
  formatRelativeTime,
  nightDateLabel,
  nightTicketParts,
  formatTicketDate,
} from "@/lib/format-date";
import { hasNightStarted, isNightOver } from "@/lib/night-window";
import { computeRecommendation, voteLeaderWarning } from "@/lib/recommendation";
import { hasMaterial, NO_MATERIAL, prepParts, sortForPrep } from "@/lib/night-prep";
import { listRulesMaterial } from "@/server/rules-material";
import { cn } from "@/lib/utils";
import { getNightForOwner, listGamesNotInNight } from "@/server/nights";
import { getDatePoll } from "@/server/date-poll";
import { DatePollRecap } from "@/components/night/date-poll-recap";
import { getRecommendationContext } from "@/server/recommendation-context";
import {
  chooseProposalAction,
  cloneNightAction,
  deleteNightAction,
  fixNightDateAction,
  proposeGameAction,
  renameParticipantAction,
  setNightGamePlayedAction,
  setNightGameScoreAction,
  setNightRecapAction,
  unproposeGameAction,
} from "./actions";
import type { Metadata } from "next";
import { pageTitle } from "@/lib/page-title";
import { ownerNightTitle } from "@/server/page-titles";
import { getRulesGuide } from "@/server/rules-guide";
import { guideOfflinePages } from "@/lib/rules-guide/offline-pages";
import { GuideOffline } from "@/components/rules-guide/guide-offline";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const name = await ownerNightTitle(id);
  return { title: pageTitle(name ?? "Soirée") };
}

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
    <h2 className="flex flex-wrap items-center gap-2 font-serif text-2xl font-bold tracking-tight">
      {step != null ? (
        // Encre sur moutarde : le blanc sur moutarde-600 restait sous 3:1.
        <span className="flex size-5 items-center justify-center rounded-full border border-ink bg-mustard-300 text-xs font-bold text-ink">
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
  const [night, poll, availableGames, session, recoContext] = await Promise.all([
    getNightForOwner(id),
    getDatePoll(id),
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
  const ticket = nightTicketParts(night);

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

  // « À réviser » : ce qu'on a pour apprendre les règles de chaque jeu
  // proposé (aide, vidéo, livret), les plus votés d'abord.
  const material = hasStarted
    ? new Map()
    : await listRulesMaterial(night.nightGames.map((ng) => ng.game.id));
  const toReview = sortForPrep(
    night.nightGames.map((ng) => ({
      id: ng.game.id,
      name: ng.game.name,
      voteCount: ng.votes.length,
      material: material.get(ng.game.id) ?? NO_MATERIAL,
    })),
  );
  const leaderWarning = voteLeaderWarning(recommendation);

  // Hors ligne : les guides des jeux au programme sont gardés en fond, pour
  // la table (tant que la soirée n'est pas finie).
  const offlineGuides = isOver
    ? []
    : (
        await Promise.all(
          night.nightGames.map(async (ng) => {
            const stored = await getRulesGuide(ng.game.id);
            if (!stored) return null;
            const base = `/library/${ng.game.id}/guide`;
            return { base, urls: guideOfflinePages(base, stored.guide) };
          }),
        )
      ).filter((g) => g !== null);

  // Sections nommées, composées dans un ordre différent selon la phase de
  // vie de la soirée (à venir = parcours d'organisation, passée = souvenir).
  const shareSection = (
    <section id="share" key="share" className="scroll-mt-6 space-y-2">
      <PhaseTitle step={hasStarted ? null : 1} label="Inviter" />
      <ShareLink
        shareCode={night.shareCode}
        title={night.title}
        dateLabel={nightDateLabel(night)}
        location={night.location}
      />
      {/* Relance assistée : récap (présents / sans réponse / lien) prêt à
          coller dans le groupe WhatsApp — seule "notification" de l'app. */}
      {!hasStarted && night.participants.length > 0 ? (
        <CopyRecapButton
          title={night.title}
          dateText={nightDateLabel(night)}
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

  const pollSection =
    night.datePending && poll.length > 0 ? (
      <section id="poll" key="poll" className="scroll-mt-6 space-y-3">
        <PhaseTitle step={null} label="Choisir la date" />
        <DatePollRecap
          nightId={night.id}
          options={poll}
          participants={night.participants}
          fixAction={fixNightDateAction}
        />
      </section>
    ) : null;

  const participantsSection = (
    <section id="participants" key="participants" className="scroll-mt-6 space-y-3">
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
          night.participants.length > 0 && !night.datePending ? (
            <span className="text-xs font-normal normal-case tracking-normal text-muted-foreground">
              {yesCount} oui · {maybeCount} peut-être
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
                  {/* Pendant le sondage, le détail par date est au-dessus. */}
                  {night.datePending ? null : <RsvpBadge rsvp={p.rsvp} />}
                  {p.lastSeenAt ? (
                    <span className="text-xs text-muted-foreground">
                      · {formatRelativeTime(p.lastSeenAt)}
                    </span>
                  ) : null}
                  {p.alternativeDate ? (
                    <span className="ml-auto text-xs text-muted-foreground">
                      propose :{" "}
                      <span>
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

  // L'horaire est indicatif et réservé à l'hôte. On ne transmet ni
  // données de prêt ni informations de rangement aux invités.
  const selected = night.datePending ? undefined :
    night.nightGames.find(ng => ng.id === night.chosenProposalId);
  const assessment = assessChoice(night.nightGames, selected?.id ?? null, yesCount, maybeCount);
  const suggested = recommendation.kind === "fit" ? recommendation.chosen : null;
  const programId = selected?.game.id ?? suggested?.gameId;
  const scheduled = !hasStarted && !night.datePending && programId
    ? await getGameById(programId)
    : null;
  const at = (minutes: number) =>
    formatTicketDate(new Date(night.date.getTime() + minutes * 60_000)).time;
  const prep = scheduled?.setupMinutes != null && scheduled.explainMinutes != null
    ? scheduled.setupMinutes + scheduled.explainMinutes
    : null;

  const prepareSection = (
    <section id="prepare" key="prepare" className="scroll-mt-6 space-y-3">
      <PhaseTitle step={hasStarted ? null : 3}
        label={hasStarted ? "Parties jouées" : "Préparer — quel jeu sortir ?"} />
      {!isOver && !night.datePending && night.nightGames.length > 0 && (
        <NightChoice
          key={night.chosenProposalId ?? "open"}
          nightId={night.id}
          current={night.chosenProposalId}
          suggested={suggested?.nightGameId ?? null}
          options={night.nightGames.map(ng => ({
            id: ng.id, name: ng.game.name, votes: ng.votes.length,
          }))}
          action={chooseProposalAction}
        />
      )}
      {!hasStarted && !night.datePending ? (
        <>
          {/* Shortlist calculée sur les réponses réelles (oui / peut-être) :
              elle s'ajuste automatiquement à mesure que les RSVP tombent. */}
          {selected ? null : recommendation.kind === "none" ? (
            <RecommendationCard recommendation={recommendation} />
          ) : (
            // Le jeu de la soirée se dévoile comme une carte, une fois.
            <RecommendationReveal
              revealKey={`${night.id}:${recommendation.chosen.gameId}`}
            >
              <RecommendationCard
                recommendation={recommendation}
                cover={
                  night.nightGames.find(
                    (ng) => ng.game.id === recommendation.chosen.gameId,
                  )?.game ?? null
                }
              />
            </RecommendationReveal>
          )}
          {scheduled && (
            <div className="rounded-2xl bg-[#302b44] p-5 text-[#fff9ed]">
              <h3 className="text-lg font-bold">{selected ? "Au programme" : "Programme proposé"} · {scheduled.name}</h3>
              {scheduled.loans.length || scheduled.partedAt ? (
                <p>Cette boîte est indisponible. Vérifie qui peut l’apporter.</p>
              ) : (
                <ol className="mt-3 space-y-2 border-l-2 border-[#ffcd83] pl-4">
                  <li>{at(0)} · Installation et explication</li>
                  {prep != null && <li>{at(prep)} · Début de partie</li>}
                  <li>{prep != null && scheduled.durationMax != null
                    ? at(prep + scheduled.durationMax) + " · Fin estimée"
                    : "Durée à vérifier avant de prévoir la suite"}</li>
                </ol>
              )}
              <Link href={`/library/${scheduled.id}?onglet=regles`}
                className="mt-4 inline-block font-semibold text-[#ffcd83] underline underline-offset-4">
                Préparer les règles →
              </Link>
            </div>
          )}
          {/* Le jeu le plus voté ne se joue pas à ce nombre : à savoir
              avant la soirée, pas à table. */}
          {leaderWarning ? (
            <p
              role="status"
              className="flex items-start gap-2 rounded-xl border border-mustard-300 bg-mustard-50 p-3 text-sm text-mustard-900 dark:border-mustard-300/35 dark:bg-mustard-300/10 dark:text-mustard-200"
            >
              <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                {leaderWarning} Propose une alternative, ou préviens les
                invités.
              </span>
            </p>
          ) : null}
          {toReview.length > 0 ? (
            <div className="rounded-xl border bg-card p-3">
              <h3 className="text-sm font-semibold">À réviser avant la soirée</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Les jeux les plus votés d&apos;abord. Les invités voient les
                mêmes règles depuis leur lien.
              </p>
              <ul className="mt-2 divide-y">
                {toReview.map((g) => {
                  const parts = prepParts(g.material);
                  return (
                    <li key={g.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{g.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {hasMaterial(g.material)
                            ? parts.join(" · ")
                            : "Rien pour l'expliquer : ni guide, ni vidéo, ni livret."}
                        </p>
                      </div>
                      <Link
                        href={`/library/${g.id}?onglet=regles`}
                        className="text-sm font-medium underline underline-offset-4"
                      >
                        {hasMaterial(g.material) ? "Règles" : "Préparer les règles"}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
        </>
      ) : null}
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
    <section id="recap" key="recap" className="scroll-mt-6 space-y-3">
      <PhaseTitle step={null} label="Notes de soirée" />
      <NightRecapEditor
        nightId={night.id}
        initial={night.recap ?? ""}
        action={setNightRecapAction}
      />
      {isOver && (night.recapClosedAt || night.nightGames.some((ng) => ng.wasPlayed)) ? (
        <Link
          href={`/nights/${night.id}/bilan`}
          className="inline-flex w-fit items-center gap-1.5 text-sm font-medium underline underline-offset-4"
        >
          Revoir le bilan : jeux joués et gagnants
        </Link>
      ) : null}
      {/* Le bilan en une image à partager, une fois la soirée finie et
          au moins un jeu marqué joué (sinon la carte n'a rien à dire). */}
      {isOver && !night.datePending && night.nightGames.some((ng) => ng.wasPlayed) ? (
        <SouvenirButton shareCode={night.shareCode} title={night.title} />
      ) : null}
    </section>
  ) : null;

  return (
    // Tirer la page vers le bas la met à jour (PullToRefresh).
    <PullToRefresh className="flex min-w-0 flex-col gap-6 py-4 lg:py-6">
      {/* Polling live des RSVP / votes / participants — pause quand l'onglet
          est en arrière-plan, et inactif une fois la soirée terminée. On
          poll PENDANT la soirée : c'est là que les votes tombent. */}
      {!isOver ? <LivePoller shareCode={night.shareCode} /> : null}
      {offlineGuides.map((g) => (
        <GuideOffline key={g.base} base={g.base} urls={g.urls} quiet />
      ))}

      <Link
        href="/nights"
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Retour aux soirées
      </Link>

      {/* L'en-tête est le billet de la soirée : talon de date à gauche,
          pointillé, puis titre, lieu et mot d'accueil. À venir, il porte
          la signature « Affiche » (moutarde, encre, ombre décalée) ;
          passée, il redevient du papier. Les actions rares (éditer,
          refaire, supprimer) sont dans le menu « ⋯ ». */}
      <header
        className={cn(
          "relative flex rounded-3xl",
          hasStarted
            ? "border bg-card shadow-paper"
            : "bg-[#302b44] text-[#fff7e6] shadow-md",
        )}
      >
        <div
          className={cn(
            "flex w-20 shrink-0 flex-col items-center justify-center border-r-2 border-dashed px-2 py-4 text-center leading-none sm:w-24",
            hasStarted ? "border-border" : "border-white/30 text-[#ffcd83]",
          )}
        >
          <span className="text-xs font-semibold uppercase tracking-wide">
            {ticket.weekday}
          </span>
          <span className="mt-1 font-heading text-4xl font-bold tabular-nums">
            {ticket.day}
          </span>
          <span className="mt-0.5 text-xs font-semibold uppercase">
            {ticket.month}
          </span>
          <span className="mt-2 text-sm font-bold tabular-nums">
            {ticket.time}
          </span>
        </div>
        <div className="min-w-0 flex-1 space-y-2 py-4 pl-4 pr-14">
          <p className="text-xs font-bold uppercase tracking-[0.18em]">
            {night.datePending ? "Sondage en cours" : isOver ? "Soirée passée" : hasStarted ? "En cours" : "Soirée à venir"}
          </p>
          <h1 className="font-serif text-2xl leading-tight font-bold [overflow-wrap:anywhere] sm:text-4xl">
            {night.title}
          </h1>
          {night.location ? (
            <p
              className={cn(
                "flex items-center gap-1.5 text-sm",
                hasStarted ? "text-muted-foreground" : "text-[#f6e8d4]",
              )}
            >
              <MapPin className="size-4 shrink-0" aria-hidden />
              <span>{night.location}</span>
            </p>
          ) : null}
          {night.description ? (
            <p className="text-sm">{night.description}</p>
          ) : null}
          {/* La date en toutes lettres, pour les lecteurs d'écran : le
              talon découpé en morceaux se lit mal. */}
          <p className="sr-only">{nightDateLabel(night)}</p>
        </div>
        <NightActionsMenu
          nightId={night.id}
          title={night.title}
          date={night.date}
          cloneAction={cloneNightAction}
          deleteAction={deleteNightAction}
        />
      </header>

      <nav aria-label="Accès rapide à la soirée" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <a href="#share" className="flex min-h-12 items-center justify-center rounded-xl border bg-card px-2 text-sm font-semibold">Invitation</a>
        <a href="#participants" className="flex min-h-12 items-center justify-center rounded-xl border bg-card px-2 text-center text-sm font-semibold">
          {night.datePending ? "Réponses" : `${yesCount} oui · ${maybeCount} peut-être`}
        </a>
        <a href="#prepare" className="flex min-h-12 items-center justify-center rounded-xl border bg-card px-2 text-sm font-semibold">
          {night.nightGames.length} jeu{night.nightGames.length > 1 ? "x" : ""}
        </a>
        {pollSection ? <a href="#poll" className="flex min-h-12 items-center justify-center rounded-xl bg-[#123d35] px-2 text-sm font-semibold text-white">Voir les dates</a>
          : hasStarted ? <a href="#recap" className="flex min-h-12 items-center justify-center rounded-xl bg-[#123d35] px-2 text-sm font-semibold text-white">Bilan</a>
          : <a href="#prepare" className="flex min-h-12 items-center justify-center rounded-xl bg-[#123d35] px-2 text-sm font-semibold text-white">Choisir le jeu</a>}
      </nav>
      {selected && !isOver && (
        <section key={selected.id} aria-label="Jeu retenu" className="animate-fade-up space-y-2 rounded-2xl bg-[#123d35] p-5 text-white">
          <p className="text-xs font-bold tracking-widest text-[#ffcd83] uppercase">Jeu retenu · visible par les invités</p>
          <h2 className="font-serif text-3xl font-bold [overflow-wrap:anywhere]">{selected.game.name}</h2>
          {assessment && <p role="status">{assessment.message} {assessment.alternative && `Plan B possible · ${assessment.alternative}`}</p>}
          <div className="flex flex-wrap gap-4 text-sm font-semibold underline underline-offset-4">
            <Link href={`/library/${selected.game.id}?onglet=regles`}>Ouvrir les règles</Link>
            <a href="#prepare">Modifier le choix</a>
          </div>
        </section>
      )}

      {/* Soirée finie, bilan pas fait : c'est la chose à faire ici. */}
      {needsRecap(
        {
          date: night.date,
          datePending: night.datePending,
          recapClosedAt: night.recapClosedAt,
          anyPlayed: night.nightGames.some((ng) => ng.wasPlayed),
        },
        now,
      ) ? (
        <RecapPrompt nightId={night.id} />
      ) : null}

      {hasStarted
        ? [
            pollSection,
            recapSection,
            prepareSection,
            participantsSection,
            shareSection,
          ]
        : [shareSection, pollSection, participantsSection, prepareSection]}
    </PullToRefresh>
  );
}
