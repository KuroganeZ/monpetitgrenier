// Layout des pages invité. Header minimal (pas de nav, pas de logout).

import type { ReactNode } from "react";
import { Mascot } from "@/components/shared/mascot";
import { ViewTracker } from "@/components/night/view-tracker";
import { getCurrentParticipant } from "@/server/participants";

type Props = {
  children: ReactNode;
  params: Promise<{ shareCode: string }>;
};

export default async function GuestLayout({ children, params }: Props) {
  const { shareCode } = await params;
  const participant = await getCurrentParticipant(shareCode);

  return (
    <div data-guide-host className="min-h-screen bg-ground">
      {/* Compte une ouverture du lien par chargement réel (hors refreshes
          RSC du LivePoller). Ne rend rien. */}
      <ViewTracker shareCode={shareCode} />
      {/* Même enseigne que côté propriétaire : Griotte et les capitales
          étroites à la couleur d'action, fondues dans la page. */}
      <header>
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 pt-3 pb-1">
          <span className="inline-flex items-center gap-2 font-heading text-xl leading-none font-extrabold tracking-wide text-primary [font-stretch:62.5%]">
            <Mascot state="accueillir" size={34} className="-my-2" />
            Mon Petit Grenier
          </span>
          {participant ? (
            <span className="text-sm text-muted-foreground">
              {participant.name}
            </span>
          ) : null}
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6 has-[[data-guide-shell]]:max-w-6xl">{children}</main>
    </div>
  );
}
