// « Bilan de la soirée » (/nights/[id]/bilan) : à quoi on a joué, qui a
// gagné, en un écran (cf. components/night/night-recap-form.tsx). Ouvert
// depuis le rappel de l'accueil ou la page de la soirée.

import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { NightRecapForm } from "@/components/night/night-recap-form";
import { nightDateLabel } from "@/lib/format-date";
import { getNightForOwner, listGamesNotInNight } from "@/server/nights";
import { listNightGamePlayers } from "@/server/night-people";
import { closeNightRecapAction } from "../actions";

export const metadata = { title: "Bilan de la soirée — Mon Petit Grenier" };

type Props = { params: Promise<{ id: string }> };

export default async function NightRecapPage({ params }: Props) {
  const { id } = await params;
  const night = await getNightForOwner(id);
  if (!night) notFound();
  const [others, playersByGame] = await Promise.all([
    listGamesNotInNight(night.id),
    listNightGamePlayers(night.id),
  ]);

  // Les présents : oui d'abord, puis peut-être (on hésite rarement sur
  // qui était là, mais un « peut-être » est souvent venu).
  const people = [
    ...night.participants.filter((p) => p.rsvp === "YES"),
    ...night.participants.filter((p) => p.rsvp === "MAYBE"),
  ].map((p) => ({ id: p.id, name: p.name }));

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 py-2">
      <Link
        href={`/nights/${night.id}`}
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground transition hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Retour à la soirée
      </Link>
      <header className="space-y-1">
        <p className="text-xs font-bold tracking-wider text-muted-foreground uppercase">
          {night.title} · {nightDateLabel(night)}
        </p>
        <h1 className="text-title">Bilan de la soirée</h1>
        <p className="text-sm text-muted-foreground">
          Coche ce à quoi vous avez joué, touche le gagnant. Tout part au
          journal, aux classements et à la carte souvenir.
        </p>
      </header>
      <NightRecapForm
        nightId={night.id}
        proposed={night.nightGames.map((ng) => ({
          nightGameId: ng.id,
          game: {
            id: ng.game.id,
            name: ng.game.name,
            imageUrl: ng.game.imageUrl,
            thumbnailUrl: ng.game.thumbnailUrl,
          },
          played: ng.wasPlayed,
          winnerParticipantId: ng.winnerParticipantId,
          playerParticipantIds: playersByGame.get(ng.id) ?? null,
        }))}
        others={others.map((g) => ({
          id: g.id,
          name: g.name,
          imageUrl: g.imageUrl,
          thumbnailUrl: g.thumbnailUrl,
        }))}
        people={people}
        defaultPlayerIds={night.participants.filter((p) => p.rsvp === "YES").map((p) => p.id)}
        action={closeNightRecapAction}
      />
    </div>
  );
}
