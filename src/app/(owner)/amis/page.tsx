// Mes amis — le carnet, enfin visible.
//
// Le carnet se remplit tout seul à chaque partie saisie : on n'y AJOUTE
// personne à la main, et c'est voulu (cf. logFinishedPlayAction). Cet
// écran sert à ce qui ne peut pas être automatique : corriger un prénom,
// réunir deux fiches d'une même personne, en retirer une.

import Link from "next/link";
import { ChevronRight, Plus, Users } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { EmptyState } from "@/components/shared/empty-state";
import { PlayerAvatar } from "@/components/player/player-avatar";
import { listPlayers } from "@/server/players";
import { playerCountsLine } from "@/lib/player-stats";
import { formatRelativeTime } from "@/lib/format-date";

export const metadata = {
  title: "Mes amis — Mon Petit Grenier",
};

export default async function FriendsPage() {
  const players = await listPlayers();

  return (
    <div className="flex flex-col gap-6 py-4 lg:py-6">
      <header className="space-y-1">
        <h1 className="text-title font-semibold tracking-tight">Mes amis</h1>
        <p className="text-sm text-muted-foreground">
          Tous ceux avec qui tu as compté des points. Touche un ami pour
          corriger son prénom ou réunir deux fiches.
        </p>
      </header>

      {players.length === 0 ? (
        <EmptyState
          icon={Users}
          title="Ton carnet est vide"
          description="Il se remplit tout seul : enregistre une partie avec des prénoms, et chaque joueur y apparaîtra."
          action={
            <Link href="/parties/nouvelle" className={buttonVariants()}>
              <Plus />
              Enregistrer une partie
            </Link>
          }
        />
      ) : (
        <ul className="divide-y overflow-hidden rounded-xl bg-card shadow-xs">
          {players.map((p) => {
            const vu = formatRelativeTime(p.lastPlayedAt);
            return (
              <li key={p.id}>
                <Link
                  href={`/amis/${p.id}`}
                  className="flex min-h-16 items-center gap-3 px-3 py-2 transition active:bg-muted/50 md:hover:bg-muted/40"
                >
                  <PlayerAvatar name={p.name} size={44} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{p.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {playerCountsLine(p)}
                      {vu ? ` · ${vu}` : ""}
                    </span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
