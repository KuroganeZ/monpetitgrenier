// La prochaine soirée, en billet posé en haut de la ludothèque.
//
// C'est ce qui restait du tableau de bord d'accueil : quand une soirée
// approche, c'est la première chose à savoir en ouvrant l'app. Sans
// soirée à venir, le billet disparaît — il n'a rien à dire.
//
// L'aplat moutarde, le contour d'encre et l'ombre décalée sont la
// signature « Affiche » : c'est le seul élément de l'écran qui la porte
// en entier, pour qu'il se remarque.

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { formatTicketDate } from "@/lib/format-date";
import type { NextNightSummary } from "@/server/home";

export function NextNightTicket({ night }: { night: NextNightSummary }) {
  const { day, time } = formatTicketDate(night.date);

  const games = night.topGame
    ? `En tête : ${night.topGame.name}`
    : night.gameCount > 0
      ? `${night.gameCount} jeu${night.gameCount > 1 ? "x" : ""} proposé${night.gameCount > 1 ? "s" : ""}`
      : "Aucun jeu proposé";

  return (
    <Link
      href={`/nights/${night.id}`}
      className="flex items-center gap-3 rounded-xl border-2 border-ink bg-mustard-300 px-3 py-2.5 text-ink shadow-[3px_3px_0_var(--color-ink)] transition-transform motion-safe:active:translate-x-0.5 motion-safe:active:translate-y-0.5 motion-safe:active:shadow-[1px_1px_0_var(--color-ink)] dark:border-mustard-500 dark:shadow-[3px_3px_0_black]"
    >
      <span className="flex w-14 shrink-0 flex-col items-center border-r-2 border-dashed border-ink/40 pr-3 text-center leading-none">
        <span className="font-heading text-base font-black capitalize">{day}</span>
        <span className="mt-1 text-[11px] font-bold">{time}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-bold">{night.title}</span>
        <span className="block truncate text-xs">
          {night.yesCount} oui
          {night.maybeCount > 0 ? ` · ${night.maybeCount} peut-être` : ""} ·{" "}
          {games}
        </span>
      </span>
      <ArrowRight className="size-4 shrink-0" />
    </Link>
  );
}
