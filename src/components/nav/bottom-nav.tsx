// Barre de navigation basse — mobile uniquement (masquée dès md).
//
// 5 entrées pouce-first : Ludothèque, Soirées, « Partie » (action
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
    label: "Ludothèque",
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
    match: ["/leaderboard", "/history", "/settings", "/bilan"],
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
      // Barre d'encre : le seul aplat sombre de l'écran, comme le cadre
      // d'une affiche. L'onglet actif passe en moutarde, le « + » en tomate.
      className="fixed inset-x-0 bottom-0 z-50 bg-ink text-ink-foreground pb-[env(safe-area-inset-bottom)] md:hidden"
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
                className="group/nav-accent flex flex-col items-center gap-0.5 pb-1.5 pt-1 text-[11px] font-medium"
              >
                {/* Le geste le plus fréquent de l'app : il se tasse sous
                    le pouce puis rebondit en le relâchant (ease-spring
                    s'applique au retour, l'enfoncement reste net). */}
                <span
                  className={cn(
                    "-mt-4 flex size-12 items-center justify-center rounded-full border-4 border-ink shadow-md transition-transform duration-300 ease-spring",
                    "motion-safe:group-active/nav-accent:scale-90 motion-safe:group-active/nav-accent:duration-75 motion-safe:group-active/nav-accent:ease-out",
                    "bg-tomato text-white",
                  )}
                >
                  <Icon className="size-5" />
                </span>
                <span className={cn(active ? "text-mustard-400" : "text-ink-foreground/75")}>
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
                "flex min-h-12 flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition",
                active
                  ? "text-mustard-400"
                  : "text-ink-foreground/75 active:text-ink-foreground",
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
