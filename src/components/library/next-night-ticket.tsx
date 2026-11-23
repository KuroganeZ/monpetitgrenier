// La prochaine soirée, en billet posé en haut de la ludothèque.
//
// C'est ce qui restait du tableau de bord d'accueil : quand une soirée
// approche, c'est la première chose à savoir en ouvrant l'app. Sans
// soirée à venir, le billet disparaît — il n'a rien à dire.
//
// L'aplat moutarde, le contour d'encre et l'ombre décalée sont la
// signature « Affiche » : c'est le seul élément de l'écran qui la porte
// en entier, pour qu'il se remarque.
//
// Compact : il partage sa ligne avec « Ce soir ? » (la ludothèque
// empilait deux grandes cartes avant les jeux). Le détail des réponses
// et des jeux est sur la page de la soirée, à un toucher.

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { formatTicketDate } from "@/lib/format-date";
import type { NextNightSummary } from "@/server/home";

export function NextNightTicket({ night }: { night: NextNightSummary }) {
  const { day, time } = formatTicketDate(night.date);

  return (
    <Link
      href={`/nights/${night.id}`}
      className="flex min-h-14 min-w-0 items-center gap-2.5 rounded-xl border-2 border-ink bg-mustard-300 px-2.5 py-2 text-ink shadow-[3px_3px_0_var(--color-ink)] transition-transform motion-safe:active:translate-x-0.5 motion-safe:active:translate-y-0.5 motion-safe:active:shadow-[1px_1px_0_var(--color-ink)] dark:border-mustard-500 dark:shadow-[3px_3px_0_black]"
    >
      {/* La date au-dessus du titre plutôt qu'en talon : à mi-largeur, le
          talon ne laissait que trois lettres au titre. */}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-xs font-bold">
          <span className="capitalize">{day}</span> · {time}
        </span>
        <span className="block truncate text-sm font-bold">{night.title}</span>
      </span>
      <ArrowRight className="size-4 shrink-0" aria-hidden />
    </Link>
  );
}
