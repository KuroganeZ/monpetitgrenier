// Page invité — accessible via le lien partageable /n/[shareCode].
// Si pas de cookie : on demande le prénom (JoinForm).
// Sinon : on affichera le contenu de la soirée (placeholder pour l'instant).

import { notFound } from "next/navigation";
import { getNightByShareCode } from "@/server/nights";
import { getCurrentParticipant } from "@/server/participants";
import { JoinForm } from "./join-form";
import { joinNightAction } from "./actions";

type Props = {
  params: Promise<{ shareCode: string }>;
};

export default async function GuestNightPage({ params }: Props) {
  const { shareCode } = await params;

  const night = await getNightByShareCode(shareCode);
  if (!night) notFound();

  const participant = await getCurrentParticipant(shareCode);

  if (!participant) {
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

  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-semibold tracking-tight">
        Bienvenue {participant.name} !
      </h1>
      <p className="text-muted-foreground">
        Tu es bien inscrit·e à la soirée{" "}
        <span className="font-medium text-foreground">{night.title}</span>.
      </p>
      <p className="text-sm italic text-muted-foreground">
        [Le détail de la soirée + RSVP + votes arrivent aux étapes 7.2 et 7.3.]
      </p>
    </div>
  );
}
