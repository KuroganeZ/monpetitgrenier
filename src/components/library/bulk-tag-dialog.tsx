// Sélection multiple : choisir un tag, puis l'ajouter à tous les jeux
// choisis ou le leur retirer. Panneau du bas sur téléphone, comme les
// filtres.

"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import type { GameTypeCategory } from "@prisma/client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { countGames } from "@/lib/bulk";
import { CATEGORY_LABELS } from "@/lib/default-game-types";
import { cn } from "@/lib/utils";

export type BulkTag = {
  id: string;
  name: string;
  emoji: string | null;
  category: GameTypeCategory;
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tags: BulkTag[];
  /** Nombre de jeux sélectionnés, pour le titre. */
  count: number;
  onApply: (typeId: string, add: boolean) => void;
};

export function BulkTagDialog({
  open,
  onOpenChange,
  tags,
  count,
  onApply,
}: Props) {
  const [chosen, setChosen] = useState<string | null>(null);
  const categories = [...new Set(tags.map((t) => t.category))];

  function apply(add: boolean) {
    if (!chosen) return;
    onApply(chosen, add);
    onOpenChange(false);
    setChosen(null);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sheet>
        <DialogHeader className="border-b px-4 py-3">
          <DialogTitle>Tag pour {countGames(count)}</DialogTitle>
          <DialogDescription>
            Choisis un tag, puis ajoute-le ou retire-le.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 overflow-y-auto px-4 py-4">
          {tags.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Aucun tag pour l&apos;instant : crée-les dans Paramètres.
            </p>
          ) : (
            categories.map((category) => (
              <fieldset key={category} className="space-y-2">
                <legend className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {CATEGORY_LABELS[category]}
                </legend>
                <div className="flex flex-wrap gap-2">
                  {tags
                    .filter((t) => t.category === category)
                    .map((tag) => (
                      <button
                        key={tag.id}
                        type="button"
                        aria-pressed={chosen === tag.id}
                        onClick={() => setChosen(tag.id)}
                        className={cn(
                          "min-h-10 rounded-full border px-3 text-sm transition",
                          chosen === tag.id
                            ? "border-ink bg-ink text-ink-foreground dark:border-mustard-300 dark:bg-mustard-300 dark:text-ink"
                            : "bg-card hover:bg-muted",
                        )}
                      >
                        {tag.emoji ? `${tag.emoji} ` : ""}
                        {tag.name}
                      </button>
                    ))}
                </div>
              </fieldset>
            ))
          )}
        </div>

        <div className="flex gap-2 border-t px-4 py-3">
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            disabled={!chosen}
            onClick={() => apply(false)}
          >
            <Minus />
            Retirer
          </Button>
          <Button
            type="button"
            className="flex-1"
            disabled={!chosen}
            onClick={() => apply(true)}
          >
            <Plus />
            Ajouter
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
