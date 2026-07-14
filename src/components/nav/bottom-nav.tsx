// Barre de navigation basse — mobile uniquement (masquée dès md).
//
// 5 entrées pouce-first : Accueil, Jeux, « Ce soir ? » (action centrale mise
// en avant), Soirées, Plus. Client component : l'état actif dépend de
// l'URL (usePathname).

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  Library,
  Menu,
  PartyPopper,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";

type Item = {
  href: string;
  label: string;
  icon: typeof Home;
  /** Préfixes d'URL considérés actifs (en plus du href). */
  match?: string[];
  /** Entrée centrale accentuée. */
  accent?: boolean;
};

const ITEMS: Item[] = [
  { href: "/", label: "Accueil", icon: Home },
  { href: "/library", label: "Jeux", icon: Library, match: ["/wishlist"] },
  { href: "/tonight", label: "Ce soir ?", icon: Sparkles, accent: true },
  { href: "/nights", label: "Soirées", icon: PartyPopper },
  {
    href: "/more",
    label: "Plus",
    icon: Menu,
    match: ["/leaderboard", "/history", "/settings"],
  },
];

function isActive(pathname: string, item: Item): boolean {
  if (item.href === "/") return pathname === "/";
  const prefixes = [item.href, ...(item.match ?? [])];
  return prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Navigation principale"
      className="fixed inset-x-0 bottom-0 z-50 border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden"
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
                className="flex flex-col items-center gap-0.5 pb-1.5 pt-1 text-[11px] font-medium"
              >
                <span
                  className={cn(
                    "-mt-4 flex size-11 items-center justify-center rounded-full border-4 border-background shadow-md transition",
                    active
                      ? "bg-amber-700 text-white"
                      : "bg-amber-600 text-white active:bg-amber-700",
                  )}
                >
                  <Icon className="size-5" />
                </span>
                <span className={cn(active ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground")}>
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
                  ? "text-amber-700 dark:text-amber-400"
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
