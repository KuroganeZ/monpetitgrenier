// L'encart « Défi » de l'accueil : le défi le plus proche d'être atteint,
// en une ligne et une barre. Un toucher ouvre tous les défis (/defis).
//
// Volontairement discret (carte simple, pas d'aplat moutarde) : la
// signature « Affiche » est réservée à ce qui est à faire maintenant
// (la soirée qui vient, un bilan en attente).

import Link from "next/link";
import { ChevronRight, Target } from "lucide-react";
import type { Challenge } from "@/lib/challenges";
import { ChallengeProgress } from "./challenge-progress";

export function ChallengeTeaser({ challenge }: { challenge: Challenge }) {
  return (
    <Link
      href="/defis"
      className="group flex items-center gap-3 rounded-xl border bg-card px-3 py-2.5 shadow-xs transition active:bg-muted/50 md:hover:shadow-md"
    >
      <Target className="size-5 shrink-0 text-primary" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-1.5 text-sm">
          <span className="shrink-0 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Défi
          </span>
          <span className="truncate font-medium">{challenge.title}</span>
        </span>
        <ChallengeProgress challenge={challenge} className="mt-1" />
      </span>
      <ChevronRight
        className="size-4 shrink-0 text-muted-foreground transition md:group-hover:translate-x-0.5"
        aria-hidden
      />
    </Link>
  );
}
