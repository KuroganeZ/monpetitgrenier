// Barre de navigation basse — mobile uniquement (masquée dès md).
//
// 5 entrées pouce-first : Jeux (la ludothèque), Soirées, « Partie » (action
// centrale mise en avant), Amis, Plus. Client component : l'état actif
// dépend de l'URL (usePathname).
//
// La ludothèque est l'accueil : l'ancien onglet « Accueil » (un tableau
// de bord) et l'onglet « Jeux » ne font plus qu'un. La place libérée va
// aux amis, deuxième pilier de l'app avec les jeux, jusque-là cachés au
// fond du menu « Plus ».
//
// Le centre porte une ÉCRITURE, pas une lecture : enregistrer une partie,
// le geste le plus fréquent à table.

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Library, Menu, PartyPopper, Plus, Users } from "lucide-react";
import { cn } from "@/lib/utils";

type Item = {
  href: string;
  label: string;
  icon: typeof Library;
  /** Préfixes d'URL considérés actifs (en plus du href). */
  match?: string[];
  /** Entrée centrale accentuée. */
  accent?: boolean;
};

const ITEMS: Item[] = [
  {
    href: "/",
    // « Ludothèque », en capitales, débordait de sa colonne au téléphone.
    label: "Jeux",
    icon: Library,
    // Les fiches de jeu, la wishlist et l'étagère font partie de la
    // ludothèque : l'onglet reste allumé quand on y descend.
    match: ["/library", "/wishlist", "/shelf"],
  },
  { href: "/nights", label: "Soirées", icon: PartyPopper },
  {
    href: "/parties/nouvelle",
    label: "Partie",
    icon: Plus,
    match: ["/parties"],
    accent: true,
  },
  { href: "/amis", label: "Amis", icon: Users },
  {
    href: "/more",
    label: "Plus",
    icon: Menu,
    match: ["/leaderboard", "/history", "/settings", "/bilan", "/defis"],
  },
];

function isActive(pathname: string, item: Item): boolean {
  // « / » ne s'allume que sur lui-même : sinon toutes les pages
  // commenceraient par lui. Ses sous-pages passent par `match`.
  const prefixes = [...(item.href === "/" ? [] : [item.href]), ...(item.match ?? [])];
  if (item.href === "/" && pathname === "/") return true;
  return prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navigation principale"
      // Même fond que la page, fermée par un trait d'encre : l'ancienne
      // barre d'encre pleine pesait sur l'écran. Libellés en capitales
      // étroites, comme les titres ; l'onglet actif prend la couleur
      // d'action (vermillon le jour, moutarde la nuit), le « + » aussi.
      className="fixed inset-x-0 bottom-0 z-50 border-t-2 border-ink bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div className="grid grid-cols-5">
        {ITEMS.map((item) => {
          const active = isActive(pathname, item);
          const Icon = item.icon;

          if (item.accent) {
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className="group/nav-accent flex flex-col items-center gap-1 pt-1 pb-1.5 font-heading text-xs leading-none font-bold tracking-wider"
              >
                {/* Le geste le plus fréquent de l'app : un jeton carré aux
                    coins ronds, cerné d'encre, qui dépasse de la barre. Il
                    s'enfonce sous le pouce (son ombre disparaît) et
                    remonte en le relâchant. */}
                <span
                  className={cn(
                    "-mt-4 flex size-12 items-center justify-center rounded-xl border-2 border-ink bg-primary text-primary-foreground",
                    "shadow-[0_3px_0_var(--color-ink)] transition-[translate,box-shadow] duration-150 ease-glide",
                    "motion-safe:group-active/nav-accent:translate-y-[3px] group-active/nav-accent:shadow-none",
                  )}
                >
                  <Icon className="size-6" strokeWidth={2.75} />
                </span>
                <span
                  className={active ? "text-primary" : "text-muted-foreground"}
                >
                  {item.label}
                </span>
              </Link>
            );
          }

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-12 flex-col items-center justify-center gap-1 font-heading text-xs leading-none font-bold tracking-wider transition",
                active
                  ? "text-primary"
                  : "text-muted-foreground active:text-foreground",
              )}
            >
              <Icon className="size-5" />
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
