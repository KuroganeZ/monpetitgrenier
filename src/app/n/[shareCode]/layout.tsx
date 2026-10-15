// Layout des pages invité. Header minimal (pas de nav, pas de logout).

import type { ReactNode } from "react";
import { Dices } from "lucide-react";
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
    <div className="min-h-screen bg-ground">
      {/* Compte une ouverture du lien par chargement réel (hors refreshes
          RSC du LivePoller). Ne rend rien. */}
      <ViewTracker shareCode={shareCode} />
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <span className="inline-flex items-center gap-2 font-semibold tracking-tight">
            <Dices className="size-5 text-mustard-600" />
            Mon Petit Grenier
          </span>
          {participant ? (
            <span className="text-sm text-muted-foreground">
              {participant.name}
            </span>
          ) : null}
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6">{children}</main>
    </div>
  );
}
