// « Règles » pendant une partie en cours : une feuille avec les fiches de
// table épinglées et les étapes de « Mon tour » du guide, chacune vers sa
// fiche. La partie reste gardée dans le téléphone (brouillon du compteur) :
// aller lire une fiche ne perd rien, on revient et on reprend.

"use client";

import { useState } from "react";
import Link from "next/link";
import { BookOpenText, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";


/** Ce que la page prépare à partir du guide du jeu. */
export type PlayRules = {
  /** Adresse du guide (clé des fiches épinglées). */
  base: string;
  /** Titre et adresse de chaque fiche, par id. */
  fiches: Record<string, { titre: string; href: string }>;
  /** Les étapes du tour, en texte simple, et la fiche de chacune. */
  tour: { texte: string; href: string | null }[];
};

export function PlayRulesButton({ rules }: { rules: PlayRules }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        <BookOpenText aria-hidden />
        Règles
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent sheet className="max-h-[90dvh]">
          <DialogHeader className="border-b px-4 py-3">
            <DialogTitle>Les règles, sans quitter la partie</DialogTitle>
            <DialogDescription>Ta partie reste gardée : reviens ici pour la reprendre.</DialogDescription>
          </DialogHeader>
          <div className="space-y-5 overflow-y-auto px-4 py-4">
            <Link href={`${rules.base}/partie`} className="flex min-h-11 items-center gap-2 rounded-lg border bg-card px-3 text-sm font-semibold text-primary"><BookOpenText className="size-4" aria-hidden />Trouver une règle<ChevronRight className="ml-auto size-4" aria-hidden /></Link>
            {rules.tour.length > 0 ? (
              <section aria-labelledby="h-mon-tour" className="flex flex-col gap-2">
                <h2 id="h-mon-tour" className="font-heading text-lg font-bold text-muted-foreground">
                  Mon tour
                </h2>
                <ol className="flex flex-col gap-2">
                  {rules.tour.map((step, i) => {
                    const inner = (
                      <>
                        <span
                          aria-hidden
                          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-mustard-300 font-heading font-extrabold text-ink"
                        >
                          {i + 1}
                        </span>
                        <span className="min-w-0 flex-1 text-sm leading-snug">{step.texte}</span>
                      </>
                    );
                    return (
                      <li key={i}>
                        {step.href ? (
                          <Link
                            href={step.href}
                            className="flex min-h-12 items-center gap-3 rounded-xl bg-card p-2.5 shadow-paper hover:bg-muted"
                          >
                            {inner}
                            <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                          </Link>
                        ) : (
                          <div className="flex min-h-12 items-center gap-3 rounded-xl bg-card p-2.5 shadow-paper">
                            {inner}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </section>
            ) : null}
            <Link
              href={`${rules.base}/partie`}
              className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold underline underline-offset-4"
            >
              Tout le guide « En partie »
            </Link>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
