// Onglet « Extensions » de Mes listes : chaque jeu de base avec ses
// extensions. Celles qu'on possède sont des boîtes pleines ; celles qu'on
// désire, en pointillé, comme une place qui attend sur l'étagère.

import Link from "next/link";
import { Puzzle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";
import { BoxThumb } from "@/components/lists/box-thumb";
import { gameHref } from "@/lib/lists";
import type { ExtensionGroup } from "@/server/lists";

export function ExtensionGroups({ groups }: { groups: ExtensionGroup[] }) {
  if (groups.length === 0) {
    return (
      <EmptyState
        icon={Puzzle}
        title="Aucune extension"
        description="Sur la fiche d'un jeu, « Ajouter une extension » la range ici, sous son jeu de base."
      />
    );
  }

  return (
    <ul className="flex flex-col gap-4">
      {groups.map((base) => {
        const owned = base.extensions.filter((e) => !e.wishlist).length;
        return (
          <li
            key={base.id}
            className="overflow-hidden rounded-xl bg-card shadow-xs"
          >
            <Link
              href={gameHref(base)}
              className="flex items-center gap-3 border-b px-3 py-3 transition active:bg-muted/50 md:hover:bg-muted/40"
            >
              <BoxThumb game={base} px={56} missing={base.wishlist} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-heading text-lg font-semibold">
                  {base.name}
                </span>
                <span className="block text-xs text-muted-foreground tabular-nums">
                  {owned} sur {base.extensions.length} extension
                  {base.extensions.length > 1 ? "s" : ""} possédée
                  {owned > 1 ? "s" : ""}
                </span>
              </span>
            </Link>
            <ul className="divide-y">
              {base.extensions.map((ext) => (
                <li key={ext.id}>
                  <Link
                    href={gameHref(ext)}
                    className="flex min-h-14 items-center gap-3 py-2 pr-3 pl-6 transition active:bg-muted/50 md:hover:bg-muted/40"
                  >
                    <BoxThumb game={ext} px={40} missing={ext.wishlist} />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">
                      {ext.name}
                    </span>
                    {ext.wishlist ? (
                      <Badge variant="wish" className="shrink-0">
                        Envie
                      </Badge>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
          </li>
        );
      })}
    </ul>
  );
}
