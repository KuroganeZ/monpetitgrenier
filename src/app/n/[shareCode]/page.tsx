// Page invité — accessible via le lien partageable /n/[shareCode].
//
// Si pas de cookie : on demande le prénom (JoinForm).
// Sinon : on affiche la soirée complète (header + ta présence + autres
// participants + jeux proposés). Les interactions RSVP / vote viennent
// aux étapes 7.3 et 8.

import type { Metadata } from "next";
import Link from "next/link";
import {
  BookOpen,
  Calendar,
  CalendarPlus,
  ChevronDown,
  Compass,
  Gamepad2,
  GlassWater,
  MapPin,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { ViewTransition } from "react";
import { notFound } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ContributionsForm } from "@/components/night/contributions-form";
import { DatePollForm } from "@/components/night/date-poll-form";
import { GuestGameBrowse, InvitePreview } from "@/components/night/invite-preview";
import { guestGameHrefs } from "@/components/night/guest-game-links";
import { GuestProposeGameDialog } from "@/components/night/guest-propose-game-dialog";
import { LivePoller } from "@/components/night/live-poller";
import { PullToRefresh } from "@/components/night/pull-to-refresh";
import { NightResults } from "@/components/night/night-results";
import type { NightPlayResult } from "@/lib/night-result";
import { SouvenirButton } from "@/components/night/souvenir-button";
import { ProposedGameCard } from "@/components/night/proposed-game-card";
import { RsvpBadge } from "@/components/night/rsvp-badge";
import { RsvpControl } from "@/components/night/rsvp-control";
import { EmptyState } from "@/components/shared/empty-state";
import {
  DATE_TO_CHOOSE,
  formatNightDate,
  nightDateLabel,
} from "@/lib/format-date";
import { isNightOver } from "@/lib/night-window";
import { NO_MATERIAL } from "@/lib/night-prep";
import { playerCountWarning } from "@/lib/recommendation";
import { listRulesMaterial } from "@/server/rules-material";
import { tallyAnswers } from "@/lib/date-poll";
import {
  estimateTotalDuration,
  formatMinutesAsDuration,
} from "@/lib/format-game";
import {
  type NightWithDetails,
  getNightByShareCode,
  getNightForGuest,
  listGamesNotInNight,
} from "@/server/nights";
import { getCurrentParticipant } from "@/server/participants";
import { getDatePoll } from "@/server/date-poll";
import { JoinForm } from "./join-form";
import {
  guestProposeGameAction,
  guestUnproposeGameAction,
  joinNightAction,
  setAlternativeDateAction,
  setContributionsAction,
  setDateAnswerAction,
  setRsvpAction,
  toggleKnownAction,
  toggleVoteAction,
} from "./actions";

type Props = {
  params: Promise<{ shareCode: string }>;
};

// Métadonnées dynamiques : génère un titre + description liés à la soirée,
// pour que le partage du lien (WhatsApp, SMS, etc.) affiche un aperçu sympa.
// L'image OG est générée par opengraph-image.tsx dans le même dossier — Next
// l'attache automatiquement comme og:image.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { shareCode } = await params;
  const night = await getNightByShareCode(shareCode);
  if (!night) return { title: "Soirée introuvable — Mon Petit Grenier" };

  const when = night.datePending
    ? DATE_TO_CHOOSE
    : `Le ${formatNightDate(night.date)}`;
  const description = night.location ? `${when} · ${night.location}` : when;
  const title = `Tu es invité·e : ${night.title}`;

  return {
    title: `${title} — Mon Petit Grenier`,
    description,
    openGraph: {
      title,
      description,
      type: "website",
    },
  };
}

/**
 * Le bilan vu par un invité : jeux joués, gagnant et scores. Note et
 * commentaire restent au propriétaire : ce sont ses notes à lui ; le
 * gagnant et les scores sont à la table.
 */
function guestResults(night: NightWithDetails): NightPlayResult[] {
  return night.nightGames.map((ng) => ({
    gameName: ng.game.name,
    wasPlayed: ng.wasPlayed,
    winnerName: ng.winnerParticipant?.name ?? null,
    scores: ng.playerScores.map((s) => ({
      name: s.participant.name,
      score: s.score,
    })),
    rating: null,
    playNote: null,
  }));
}

export default async function GuestNightPage({ params }: Props) {
  const { shareCode } = await params;

  // Parallélisé : 2 requêtes indépendantes. Le comptage de vue est géré
  // hors rendu par <ViewTracker> (dans le layout) → POST /track, pour ne
  // pas être ré-incrémenté par le router.refresh() du LivePoller.
  const [night, me] = await Promise.all([
    getNightForGuest(shareCode),
    getCurrentParticipant(shareCode),
  ]);
  if (!night) notFound();

  // Liste des jeux que l'invité peut proposer : tous les jeux possédés
  // qui ne sont pas déjà dans la soirée. Fetch séparé car dépend du
  // night.id qu'on n'a qu'après le Promise.all précédent. Coût marginal
  // (une seule requête indexée).
  const availableGames = await listGamesNotInNight(night.id);
  const poll = night.datePending ? await getDatePoll(night.id) : [];

  // Terminée = début + 8 h, PAS `date < now`. Sinon toute la page bascule
  // en lecture seule à l'heure pile du début, c'est-à-dire au moment où
  // les invités arrivent. Cf. src/lib/night-window.ts.
  // Server Component : rendu ponctuel par requête, pas de re-render
  // réactif comme côté client. new Date() est sémantiquement correct ici.
  const isOver = isNightOver(night.date, new Date());
  // Pour chaque jeu proposé : se jouera-t-il au nombre de présents, et
  // a-t-on de quoi en réviser les règles avant de venir ?
  const yesCount = night.participants.filter((p) => p.rsvp === "YES").length;
  const maybeCount = night.participants.filter((p) => p.rsvp === "MAYBE").length;
  const material = await listRulesMaterial(
    night.nightGames.map((ng) => ng.game.id),
  );

  if (!me) {
    // Soirée terminée + jamais inscrit : inutile d'afficher le JoinForm,
    // joinNightAction refuserait de toute façon (« terminée »).
    //
    // Le bilan reste lisible : un invité qui rouvre le lien sur un autre
    // téléphone (ou en navigation privée) a perdu son cookie, mais il était
    // peut-être là. Il voit ce qui a été joué et la carte souvenir, en
    // lecture seule ; avant, il tombait sur une impasse.
    if (isOver) {
      const played = night.nightGames.some((ng) => ng.wasPlayed);
      return (
        <div className="flex flex-col gap-6 py-2">
          <header className="space-y-2">
            <p className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
              Soirée terminée · {nightDateLabel(night)}
            </p>
            <h1 className="text-title">{night.title}</h1>
            <p className="text-sm text-muted-foreground">
              Il n&apos;est plus possible de la rejoindre
              {played ? ", mais voici comment elle s'est passée." : "."}
            </p>
          </header>
          <NightResults results={guestResults(night)} />
          <GuestGameBrowse shareCode={shareCode} games={night.nightGames.map(ng => ng.game)} material={material} />
          {!night.datePending && played ? (
            <SouvenirButton shareCode={shareCode} title={night.title} />
          ) : null}
          {!played ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center text-muted-foreground">
              <Calendar className="size-10" aria-hidden />
              <p className="text-sm">
                L&apos;organisateur n&apos;a pas encore noté ce qui a été joué.
              </p>
            </div>
          ) : null}
        </div>
      );
    }
    return (
      <JoinForm
        shareCode={shareCode}
        hostName={night.owner.name}
        nightTitle={night.title}
        nightDateLabel={nightDateLabel(night)}
        nightLocation={night.location}
        description={night.description}
        preview={
          <InvitePreview
            comingNames={night.participants
              .filter((p) => p.rsvp === "YES")
              .map((p) => p.name)}
            games={night.nightGames.map((ng) => ng.game)}
            shareCode={shareCode}
            material={material}
          />
        }
        action={joinNightAction}
      />
    );
  }

  // Avant le RSVP, la présence reste la première action. Le détail des
  // jeux et les règles restent lisibles ; seul le reste et les mutations
  // sont gated par le parcours existant. Une soirée terminée reste lisible.
  const hasAnswered = me.rsvp != null;
  // « Avant la soirée » : dans les 2 jours qui la précèdent, les jeux qui
  // ont un guide des règles et que cet invité ne connaît pas encore.
  const PREP_WINDOW_MS = 2 * 24 * 60 * 60 * 1000;
  const toLearn =
    !isOver && !night.datePending && night.date.getTime() - new Date().getTime() <= PREP_WINDOW_MS
      ? night.nightGames.filter(
          (ng) =>
            material.get(ng.game.id)?.hasGuide &&
            !ng.knownBy.some((k) => k.participant.id === me.id),
        )
      : [];

  const showRest = isOver || hasAnswered;
  const selected = !night.datePending && !isOver && showRest
    ? night.nightGames.find(ng => ng.id === night.chosenProposalId)
    : null;
  const myVotes = night.nightGames.filter(ng =>
    ng.votes.some(v => v.participantId === me.id),
  ).length;
  const myContrib = Boolean(me.foodContribution || me.drinkContribution);

  return (
    // Tirer la page vers le bas la met à jour (PullToRefresh).
    <PullToRefresh className="flex min-w-0 flex-col gap-6 py-2">
      {/* Polling live des changements (RSVP, votes, nouveaux jeux) — pause
          quand l'onglet est en arrière-plan. */}
      {!isOver ? <LivePoller shareCode={shareCode} /> : null}

      {/* Header soirée : le même billet que l'invitation (JoinForm). Le
          talon moutarde dit quoi, quand, où ; le dessous papier garde le
          mot de l'organisateur et l'ajout au calendrier. */}
      <header className="overflow-hidden rounded-xl border bg-card">
        <div className="space-y-2 p-4 sm:p-5 [overflow-wrap:anywhere]">
          <p className="text-xs font-bold text-primary uppercase tracking-wider">
            {night.owner.name} t&apos;invite
          </p>
          <h1 className="text-title">{night.title}</h1>
          <div className="space-y-1 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <Calendar className="size-4 shrink-0" />
              <span>{nightDateLabel(night)}</span>
            </div>
            {night.location ? (
              <div className="flex items-center gap-2">
                <MapPin className="size-4 shrink-0" />
                <span>{night.location}</span>
              </div>
            ) : null}
          </div>
        </div>
        {/* Sans mot d'accueil, un sondage n'a rien à mettre ici. */}
        {night.description || !night.datePending ? (
          <div className="space-y-3 border-t px-4 py-4 sm:px-5">
            {night.description ? (
              <p className="text-sm text-foreground">{night.description}</p>
            ) : null}
            {night.datePending ? null : !isOver ? (
              <a
                href={`/n/${shareCode}/calendar`}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                <CalendarPlus />
                Ajouter à mon calendrier
              </a>
            ) : (
              <p className="text-xs italic text-muted-foreground">
                Cette soirée est terminée — tu ne peux plus modifier ta réponse.
              </p>
            )}
          </div>
        ) : null}
      </header>

      {/* 1. Ta présence — toujours en premier, c'est la porte d'entrée. */}
      <section id="presence" className="scroll-mt-4 space-y-3">
        <h2 className="font-heading text-lg font-bold">
          Ta présence
        </h2>
        <Card className="gap-3 rounded-xl py-4">
          <CardHeader className="px-5">
            <CardTitle className="text-base">{me.name}</CardTitle>
            <CardDescription>
              {night.datePending
                ? "Quelles dates te conviennent ?"
                : "Tu viens à cette soirée ?"}
            </CardDescription>
          </CardHeader>
          <CardContent className="px-5">
            {night.datePending ? (
              <DatePollForm
                shareCode={shareCode}
                disabled={isOver}
                action={setDateAnswerAction}
                options={poll.map((option) => {
                  const tally = tallyAnswers(option.votes.map((v) => v.answer));
                  return {
                    id: option.id,
                    label: formatNightDate(option.date),
                    answer:
                      option.votes.find((v) => v.participantId === me.id)
                        ?.answer ?? null,
                    yes: tally.yes,
                    maybe: tally.maybe,
                  };
                })}
              />
            ) : (
              <RsvpControl
                shareCode={shareCode}
                isOver={isOver}
                initialRsvp={me.rsvp}
                initialAlternativeDate={me.alternativeDate}
                setRsvpAction={setRsvpAction}
                setAlternativeDateAction={setAlternativeDateAction}
              />
            )}
          </CardContent>
        </Card>
      </section>

      {selected && (() => {
        const links = guestGameHrefs(shareCode, selected.game.id, material.get(selected.game.id) ?? NO_MATERIAL);
        return (
          <section aria-label="Jeu retenu" className="space-y-2 rounded-xl border border-teal/50 bg-ticket p-4 sm:p-5">
            <p className="text-xs font-bold tracking-wider text-teal uppercase">Jeu retenu par l’hôte</p>
            <h2 className="text-xl font-heading font-bold [overflow-wrap:anywhere]">{selected.game.name}</h2>
            <div className="flex flex-wrap gap-2">
              <Link href={links.detail} className={buttonVariants({ variant: "outline" })}>Voir la fiche</Link>
              {links.rules ? <Link href={links.rules} className={buttonVariants({ variant: "outline" })}>Consulter les règles</Link> : null}
            </div>
          </section>
        );
      })()}

      {/* Le bilan, sur une soirée terminée. Placé AVANT les notes de
          soirée : c'est le résultat qu'on vient chercher en rouvrant le
          lien le lendemain, pas le commentaire de l'organisateur.
          Aucune requête de plus — winnerParticipant et playerScores sont
          dans DETAILS_INCLUDE depuis toujours, et n'étaient rendus nulle
          part côté invité. */}
      {isOver ? (
        <NightResults results={guestResults(night)} />
      ) : null}
      {/* La carte souvenir : le bilan en une image à partager. */}
      {isOver && !night.datePending && night.nightGames.some((ng) => ng.wasPlayed) ? (
        <SouvenirButton shareCode={shareCode} title={night.title} />
      ) : null}

      {/* Notes de soirée (read-only, uniquement si soirée terminée et notes présentes) */}
      {isOver && night.recap ? (
        <section className="space-y-3">
          <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
            Notes de soirée
          </h2>
          <p className="whitespace-pre-line rounded-lg bg-card shadow-xs p-4 text-sm leading-relaxed">
            {night.recap}
          </p>
        </section>
      ) : null}

      {/* Tant que pas de réponse (soirée à venir) : on invite à répondre
          avant de dévoiler le reste. */}
      {!showRest ? (
        <div className="rounded-lg border border-mustard-300 bg-mustard-50 p-4 text-sm text-mustard-950 dark:border-mustard-300/35 dark:bg-mustard-300/15 dark:text-mustard-100">
          <p>
            <span aria-hidden>↑ </span>Réponds à{" "}
            <span className="font-medium">
              {night.datePending
                ? "au moins une date"
                : "« Tu viens à cette soirée ? »"}
            </span>{" "}
            ci-dessus pour pouvoir voter et voir les autres informations.
          </p>
        </div>
      ) : null}

      {!showRest && (
        <GuestGameBrowse shareCode={shareCode} games={night.nightGames.map(ng => ng.game)} material={material} />
      )}

      {showRest ? (
        <>
          {!isOver && (
            <nav aria-label="Ma soirée" className="flex flex-wrap gap-2 text-sm font-semibold">
              <a href="#presence" className="rounded-xl border bg-card px-3 py-3">Ma réponse</a>
              <a href="#jeux" className="rounded-lg border border-teal/50 bg-ticket px-3 py-3 font-semibold text-teal">
                Jeux · {myVotes} vote{myVotes > 1 ? "s" : ""}
              </a>
              <a href="#invites" className="rounded-xl border bg-card px-3 py-3">Qui vient ?</a>
              <a href="#apports" className="rounded-xl border bg-card px-3 py-3">À apporter</a>
            </nav>
          )}

          {/* Avant la soirée : apprendre les jeux qu'on ne connaît pas encore. */}
          {toLearn.length > 0 ? (
            <section
              aria-labelledby="h-avant-soiree"
              className="flex flex-col gap-2 rounded-2xl border-2 border-dashed border-teal/50 bg-card p-4"
            >
              <h2 id="h-avant-soiree" className="flex items-center gap-2 font-heading text-lg font-bold">
                <Compass className="size-5 text-teal" aria-hidden />
                Avant la soirée : {toLearn.length} jeu{toLearn.length > 1 ? "x" : ""} à découvrir
              </h2>
              <p className="text-sm text-muted-foreground">
                Quelques minutes avec Griotte, et tu arrives en connaissant les règles.
              </p>
              <ul className="flex flex-wrap gap-2">
                {toLearn.map((ng) => (
                  <li key={ng.id}>
                    <Link
                      href={`/n/${shareCode}/jeux/${ng.game.id}/guide/decouvrir`}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-teal px-4 text-sm font-semibold text-teal-foreground"
                    >
                      Apprendre {ng.game.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {/* Jeux proposés */}
          <section id="jeux" className="scroll-mt-4 space-y-3">
            <h2 className="flex flex-wrap items-center gap-2 font-heading text-lg font-bold">
              <Gamepad2 className="size-4" />
              Jeux proposés ({night.nightGames.length})
              {(() => {
                const totalDuration = estimateTotalDuration(
                  night.nightGames.map((ng) => ng.game),
                );
                return totalDuration != null ? (
                  <span className="text-xs font-normal normal-case tracking-normal text-muted-foreground">
                    · ~{formatMinutesAsDuration(totalDuration)} si on joue à
                    tout
                  </span>
                ) : null;
              })()}
            </h2>

            {/* Accès mis en avant aux fiches des jeux. */}
            <a
              href={`/n/${shareCode}/jeux`}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <BookOpen />
              Voir les jeux &amp; leurs aides
            </a>

            {/* CTA "Propose un jeu de la biblio" — visible si l'invité peut
                (RSVP YES/MAYBE + soirée non terminée). Une fois proposé, le
                CTA est remplacé par un bandeau "Tu as proposé X — Retirer". */}
            {!isOver
              ? (() => {
                  const myProposedNightGame = night.nightGames.find(
                    (ng) => ng.proposedByParticipant?.id === me.id,
                  );
                  const myProposal = myProposedNightGame
                    ? {
                        nightGameId: myProposedNightGame.id,
                        gameName: myProposedNightGame.game.name,
                      }
                    : null;
                  const canPropose = me.rsvp === "YES" || me.rsvp === "MAYBE";
                  const cannotProposeReason =
                    "Réponds oui ou peut-être ci-dessus pour proposer un jeu.";
                  return (
                    <GuestProposeGameDialog
                      shareCode={shareCode}
                      availableGames={availableGames}
                      myProposal={myProposal}
                      canPropose={canPropose}
                      cannotProposeReason={cannotProposeReason}
                      proposeAction={guestProposeGameAction}
                      unproposeAction={guestUnproposeGameAction}
                    />
                  );
                })()
              : null}

            {night.nightGames.length > 0 &&
            !isOver &&
            me.rsvp !== "YES" &&
            me.rsvp !== "MAYBE" ? (
              <div className="rounded-lg border border-mustard-300 bg-mustard-50 p-4 text-sm text-mustard-950 dark:border-mustard-300/35 dark:bg-mustard-300/15 dark:text-mustard-100">
                <p>
                  <span aria-hidden>↑ </span>Réponds{" "}
                  <span className="font-medium">oui</span> ou{" "}
                  <span className="font-medium">peut-être</span> ci-dessus pour
                  pouvoir voter sur les jeux.
                </p>
              </div>
            ) : null}
            {night.nightGames.length === 0 ? (
              <EmptyState
                icon={Gamepad2}
                mascot="reflexion"
                title="Aucun jeu proposé pour le moment"
                description="L'organisateur en ajoutera bientôt — ou propose-en un toi-même via le bouton ci-dessus."
              />
            ) : (
              <div className="min-w-0 space-y-3">
                {/* Les plus votés d'abord (à égalité, l'ordre des
                    propositions). Quand un vote change le classement, les
                    cartes glissent à leur nouvelle place (View Transition,
                    à chaque mise à jour du LivePoller). */}
                {[...night.nightGames]
                  .sort((a, b) => b.votes.length - a.votes.length)
                  .map((ng) => {
                  const iVoted = ng.votes.some(
                    (v) => v.participantId === me.id,
                  );
                  const canVote =
                    !isOver && (me.rsvp === "YES" || me.rsvp === "MAYBE");
                  const cannotVoteReason = isOver
                    ? "Cette soirée est terminée."
                    : "Réponds oui ou peut-être pour voter.";
                  const isMyProposal = ng.proposedByParticipant?.id === me.id;
                  const links = guestGameHrefs(shareCode, ng.game.id, material.get(ng.game.id) ?? NO_MATERIAL);
                  return (
                    <ViewTransition
                      key={ng.id}
                      name={`proposed-${ng.id}`}
                      update="vote-move"
                      default="none"
                    >
                    <ProposedGameCard
                      game={ng.game}
                      nightGameId={ng.id}
                      shareCode={shareCode}
                      voteCount={ng.votes.length}
                      iVoted={iVoted}
                      isSelected={ng.id === selected?.id}
                      canVote={canVote}
                      cannotVoteReason={cannotVoteReason}
                      proposedBy={ng.proposedByParticipant}
                      isMyProposal={isMyProposal}
                      toggleVoteAction={toggleVoteAction}
                      othersWhoKnow={ng.knownBy
                        .filter((k) => k.participant.id !== me.id)
                        .map((k) => k.participant.name)}
                      iKnow={ng.knownBy.some((k) => k.participant.id === me.id)}
                      canSayKnown={!isOver}
                      toggleKnownAction={toggleKnownAction}
                      fitWarning={
                        isOver
                          ? null
                          : playerCountWarning(ng.game, yesCount, maybeCount)
                      }
                      rulesHref={links.rules}
                      learnHref={links.learn}
                    />
                    </ViewTransition>
                  );
                })}
              </div>
            )}
          </section>

          {/* 2. Qui vient */}
          <section id="invites" className="scroll-mt-4 space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-muted-foreground">
              <Users className="size-4" />
              Invités ({night.participants.length})
            </h2>
            <ul className="divide-y rounded-lg bg-card shadow-xs">
              {night.participants.map((p) => {
                const isMe = p.id === me.id;
                const hasContrib = p.foodContribution || p.drinkContribution;
                return (
                  <li key={p.id} className="space-y-1 px-4 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 font-medium">
                        {p.name}
                        {isMe ? (
                          <span className="rounded-full bg-mustard-100 px-2 py-0.5 text-xs font-medium text-mustard-800 dark:bg-mustard-300/15 dark:text-mustard-200">
                            toi
                          </span>
                        ) : null}
                      </span>
                      {/* Pendant le sondage, un « oui » ne dirait pas à
                          quelle date : on attend qu'elle soit fixée. */}
                      {night.datePending ? null : <RsvpBadge rsvp={p.rsvp} />}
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
          </section>

          {/* 4. Ce que tu apportes — facultatif, replié par défaut (ouvert
              si déjà renseigné). Dépliant natif : zéro JS. */}
          {!isOver ? (
            <section id="apports" className="scroll-mt-4">
              <details
                open={myContrib}
                className="group rounded-lg bg-card shadow-xs"
              >
                {/* Libellé et aide l'un sous l'autre : côte à côte, ils
                    se coupaient tous deux en deux lignes sur téléphone. */}
                <summary className="flex min-h-14 cursor-pointer select-none items-center gap-3 px-5 py-3 text-sm font-medium">
                  <UtensilsCrossed className="size-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 flex-1">
                    <span className="block">Ce que tu apportes</span>
                    <span className="block text-xs font-normal text-muted-foreground group-open:hidden">
                      Facultatif — touche pour ajouter
                    </span>
                  </span>
                  <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                </summary>
                <div className="border-t px-5 py-4">
                  <ContributionsForm
                    shareCode={shareCode}
                    initial={{
                      foodContribution: me.foodContribution ?? "",
                      drinkContribution: me.drinkContribution ?? "",
                    }}
                    action={setContributionsAction}
                  />
                </div>
              </details>
            </section>
          ) : null}
        </>
      ) : null}
    </PullToRefresh>
  );
}
