// « Au hasard » dans les résultats de « Ce soir ? » : quand personne
// n'arrive à choisir, le grenier tire un jeu parmi ceux qui conviennent.
//
// Les jeux arrivent déjà préparés par le serveur (temps, raison) : ce
// composant ne fait que tirer au sort et afficher.

"use client";

import { useState } from "react";
import Link from "next/link";
import { Dices, RefreshCw } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { drawAnother } from "@/lib/tonight";

export type RandomPick = {
  id: string;
  name: string;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  /** « 2–4 joueurs · 45 min + ~10 min d'explication » */
  details: string;
  /** « Jamais sorti de sa boîte » */
  reason: string;
};

export function TonightRandom({ picks }: { picks: RandomPick[] }) {
  const [index, setIndex] = useState<number | null>(null);
  const pick = index == null ? null : picks[index];

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="w-full bg-card"
        onClick={() => setIndex(drawAnother(picks.length, null))}
      >
        <Dices />
        Au hasard
      </Button>

      <Dialog
        open={pick != null}
        onOpenChange={(open) => {
          if (!open) setIndex(null);
        }}
      >
        <DialogContent sheet>
          <DialogHeader className="border-b px-4 py-3">
            <DialogTitle>Tiré du grenier</DialogTitle>
          </DialogHeader>

          {pick ? (
            <div
              aria-live="polite"
              className="flex flex-col items-center gap-3 px-4 py-5 text-center"
            >
              <span className="relative size-44 overflow-hidden rounded-md bg-muted shadow-box ring-1 ring-foreground/10">
                {(pick.imageUrl ?? pick.thumbnailUrl) ? (
                  <GameImage
                    imageUrl={pick.imageUrl}
                    thumbnailUrl={pick.thumbnailUrl}
                    sizes="176px"
                    fit="contain"
                  />
                ) : (
                  <GamePlaceholder name={pick.name} className="size-full" />
                )}
              </span>
              <div className="space-y-1">
                <p className="font-heading text-xl font-bold text-balance">
                  {pick.name}
                </p>
                <p className="text-sm text-muted-foreground tabular-nums">
                  {pick.details}
                </p>
                <p className="text-sm font-medium">{pick.reason}</p>
              </div>
            </div>
          ) : null}

          <div className="flex gap-2 border-t px-4 py-3">
            {picks.length > 1 ? (
              <Button
                type="button"
                variant="outline"
                className="flex-1"
                onClick={() => setIndex(drawAnother(picks.length, index))}
              >
                <RefreshCw />
                Relancer
              </Button>
            ) : null}
            {pick ? (
              <Link
                href={`/library/${pick.id}`}
                className={buttonVariants({ className: "flex-1" })}
              >
                Voir la fiche
              </Link>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
