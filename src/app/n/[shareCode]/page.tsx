// Page invité — accessible via le lien partageable /n/[shareCode].
//
// Si pas de cookie : on demande le prénom (JoinForm).
// Sinon : on affiche la soirée complète (header + ta présence + autres
// participants + jeux proposés). Les interactions RSVP / vote viennent
// aux étapes 7.3 et 8.

import { Calendar, Gamepad2, MapPin, Users } from "lucide-react";
import { notFound } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ProposedGameCard } from "@/components/night/proposed-game-card";
import { RecommendationCard } from "@/components/night/recommendation-card";
import { RsvpBadge } from "@/components/night/rsvp-badge";
import { RsvpControl } from "@/components/night/rsvp-control";
import { formatNightDate } from "@/lib/format-date";
import { computeRecommendation } from "@/lib/recommendation";
import { getNightForGuest } from "@/server/nights";
import { getCurrentParticipant } from "@/server/participants";
import { JoinForm } from "./join-form";
import {
  joinNightAction,
  setAlternativeDateAction,
  setRsvpAction,
  toggleVoteAction,
} from "./actions";

type Props = {
  params: Promise<{ shareCode: string }>;
};

export default async function GuestNightPage({ params }: Props) {
  const { shareCode } = await params;

  const night = await getNightForGuest(shareCode);
  if (!night) notFound();

  const me = await getCurrentParticipant(shareCode);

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

  const others = night.participants.filter((p) => p.id !== me.id);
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
    })),
    participants: night.participants.map((p) => ({ rsvp: p.rsvp })),
  });

  return (
    <div className="flex flex-col gap-8 py-2">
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
        ) : null}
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
          Les autres invités ({others.length})
        </h2>
        {others.length === 0 ? (
          <p className="text-sm italic text-muted-foreground">
            Tu es le premier à rejoindre cette soirée.
          </p>
        ) : (
          <ul className="divide-y rounded-lg border bg-card">
            {others.map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between px-4 py-3"
              >
                <span className="font-medium">{p.name}</span>
                <RsvpBadge rsvp={p.rsvp} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Jeux proposés */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-wide text-muted-foreground">
          <Gamepad2 className="size-4" />
          Jeux proposés ({night.nightGames.length})
        </h2>
        {!isPast && me.rsvp !== "YES" && me.rsvp !== "MAYBE" ? (
          <p className="text-xs italic text-muted-foreground">
            Réponds oui ou peut-être pour pouvoir voter sur les jeux.
          </p>
        ) : null}
        {night.nightGames.length === 0 ? (
          <p className="text-sm italic text-muted-foreground">
            Aucun jeu proposé pour le moment.
          </p>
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
