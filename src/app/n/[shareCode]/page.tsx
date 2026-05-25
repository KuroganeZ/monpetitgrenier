// Page invité — accessible via le lien partageable /n/[shareCode].
//
// Si pas de cookie : on demande le prénom (JoinForm).
// Sinon : on affiche la soirée complète (header + ta présence + autres
// participants + jeux proposés). Les interactions RSVP / vote viennent
// aux étapes 7.3 et 8.

import type { Metadata } from "next";
import {
  Calendar,
  CalendarPlus,
  Dices,
  Gamepad2,
  GlassWater,
  MapPin,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { notFound } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ContributionsForm } from "@/components/night/contributions-form";
import { LivePoller } from "@/components/night/live-poller";
import { ProposedGameCard } from "@/components/night/proposed-game-card";
import { RecommendationCard } from "@/components/night/recommendation-card";
import { RsvpBadge } from "@/components/night/rsvp-badge";
import { RsvpControl } from "@/components/night/rsvp-control";
import { EmptyState } from "@/components/shared/empty-state";
import { formatNightDate } from "@/lib/format-date";
import {
  estimateTotalDuration,
  formatMinutesAsDuration,
} from "@/lib/format-game";
import { computeRecommendation } from "@/lib/recommendation";
import {
  getNightByShareCode,
  getNightForGuest,
  trackNightView,
} from "@/server/nights";
import { getCurrentParticipant } from "@/server/participants";
import { getRecommendationContext } from "@/server/recommendation-context";
import { JoinForm } from "./join-form";
import {
  joinNightAction,
  setAlternativeDateAction,
  setContributionsAction,
  setRsvpAction,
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

  const dateStr = formatNightDate(night.date);
  const description = night.location
    ? `Le ${dateStr} · ${night.location}`
    : `Le ${dateStr}`;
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

export default async function GuestNightPage({ params }: Props) {
  const { shareCode } = await params;

  // Parallélisé : 4 requêtes indépendantes. trackNightView est en
  // best-effort (silent fail interne), elle ne bloque jamais le rendu.
  const [night, me, recoContext] = await Promise.all([
    getNightForGuest(shareCode),
    getCurrentParticipant(shareCode),
    getRecommendationContext(),
    trackNightView(shareCode),
  ]);
  if (!night) notFound();

  if (!me) {
    return (
      <JoinForm
        shareCode={shareCode}
        nightTitle={night.title}
        nightDate={night.date}
        nightLocation={night.location}
        action={joinNightAction}
      />
    );
  }

  const isPast = night.date.getTime() < Date.now();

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

  return (
    <div className="flex flex-col gap-8 py-2">
      {/* Polling live des changements (RSVP, votes, nouveaux jeux) — pause
          quand l'onglet est en arrière-plan. */}
      {!isPast ? <LivePoller /> : null}

      {/* Header soirée */}
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">{night.title}</h1>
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
          <p className="pt-1 text-sm text-foreground">{night.description}</p>
        ) : null}
        {isPast ? (
          <p className="pt-2 text-xs italic text-muted-foreground">
            Cette soirée est passée — tu ne peux plus modifier ta réponse.
          </p>
        ) : (
          <a
            href={`/n/${shareCode}/calendar`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <CalendarPlus />
            Ajouter à mon calendrier
          </a>
        )}
      </header>

      {/* Ta présence */}
      <section className="space-y-3">
        <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
          Ta présence
        </h2>
        <Card className="py-5">
          <CardHeader className="px-5">
            <CardTitle className="text-base">{me.name}</CardTitle>
            <CardDescription>Tu viens à cette soirée ?</CardDescription>
          </CardHeader>
          <CardContent className="px-5">
            <RsvpControl
              shareCode={shareCode}
              isPast={isPast}
              initialRsvp={me.rsvp}
              initialAlternativeDate={me.alternativeDate}
              setRsvpAction={setRsvpAction}
              setAlternativeDateAction={setAlternativeDateAction}
            />
          </CardContent>
        </Card>
      </section>

      {/* Notes de soirée (read-only, uniquement si soirée passée et notes présentes) */}
      {isPast && night.recap ? (
        <section className="space-y-3">
          <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
            Notes de soirée
          </h2>
          <p className="whitespace-pre-line rounded-lg border bg-card p-4 text-sm leading-relaxed">
            {night.recap}
          </p>
        </section>
      ) : null}

      {/* Ce que j'apporte */}
      {!isPast ? (
        <section className="space-y-3">
          <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
            Ce que tu apportes
          </h2>
          <Card className="py-5">
            <CardContent className="px-5">
              <ContributionsForm
                shareCode={shareCode}
                initial={{
                  proposedGameName: me.proposedGameName ?? "",
                  foodContribution: me.foodContribution ?? "",
                  drinkContribution: me.drinkContribution ?? "",
                }}
                action={setContributionsAction}
              />
            </CardContent>
          </Card>
        </section>
      ) : null}

      {/* Recommandation */}
      <section className="space-y-3">
        <h2 className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
          Recommandation
        </h2>
        <RecommendationCard recommendation={recommendation} />
      </section>

      {/* Qui vient */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-muted-foreground">
          <Users className="size-4" />
          Invités ({night.participants.length})
        </h2>
        <ul className="divide-y rounded-lg border bg-card">
          {night.participants.map((p) => {
            const isMe = p.id === me.id;
            const hasContrib =
              p.proposedGameName || p.foodContribution || p.drinkContribution;
            return (
              <li key={p.id} className="space-y-1 px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-medium">
                    {p.name}
                    {isMe ? (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                        toi
                      </span>
                    ) : null}
                  </span>
                  <RsvpBadge rsvp={p.rsvp} />
                </div>
                {hasContrib ? (
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    {p.proposedGameName ? (
                      <span className="inline-flex items-center gap-1">
                        <Dices className="size-3" />
                        {p.proposedGameName}
                      </span>
                    ) : null}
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

      {/* Jeux proposés */}
      <section className="space-y-3">
        <h2 className="flex flex-wrap items-center gap-2 text-sm font-medium uppercase tracking-wide text-muted-foreground">
          <Gamepad2 className="size-4" />
          Jeux proposés ({night.nightGames.length})
          {(() => {
            const totalDuration = estimateTotalDuration(
              night.nightGames.map((ng) => ng.game),
            );
            return totalDuration != null ? (
              <span className="text-xs font-normal normal-case tracking-normal text-muted-foreground">
                · ~{formatMinutesAsDuration(totalDuration)} si on joue à tout
              </span>
            ) : null;
          })()}
        </h2>
        {night.nightGames.length > 0 &&
        !isPast &&
        me.rsvp !== "YES" &&
        me.rsvp !== "MAYBE" ? (
          <div className="rounded-lg border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900 dark:border-sky-800 dark:bg-sky-950 dark:text-sky-200">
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
            title="Aucun jeu proposé pour le moment"
            description="L'organisateur en ajoutera bientôt — repasse plus tard."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {night.nightGames.map((ng) => {
              const iVoted = ng.votes.some((v) => v.participantId === me.id);
              const canVote =
                !isPast && (me.rsvp === "YES" || me.rsvp === "MAYBE");
              const cannotVoteReason = isPast
                ? "Cette soirée est passée."
                : "Réponds oui ou peut-être pour voter.";
              return (
                <ProposedGameCard
                  key={ng.id}
                  game={ng.game}
                  nightGameId={ng.id}
                  shareCode={shareCode}
                  voteCount={ng.votes.length}
                  iVoted={iVoted}
                  canVote={canVote}
                  cannotVoteReason={cannotVoteReason}
                  toggleVoteAction={toggleVoteAction}
                />
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
