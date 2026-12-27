// « Feuille de score » : le décompte final d'un jeu, catégorie par catégorie,
// quand son guide des règles le donne (jeu.decompte).
//
// Un joueur à la fois (onglets par prénom) : au téléphone, une colonne par
// joueur serait trop étroite pour le doigt. Les cases sont numériques, le
// total se calcule tout seul, et « Reporter les totaux » remplit le score
// de chaque joueur dans le formulaire de la partie. Le détail ne
// s'enregistre pas (lib/score-sheet.ts).
//
// Les cases vivent chez le formulaire (`values`) : refermer la feuille ne
// perd rien, et le compteur de partie en cours les garde avec la partie.
//
// Deux présentations du même contenu (ScoreSheetPanel) : dans une feuille
// qui s'ouvre (ScoreSheetButton, « C'est déjà fini »), ou en grand dans la
// page quand on compte en direct avec le décompte du guide.

"use client";

import { useState } from "react";
import { ClipboardList } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cleanCell, sheetTotal, sheetTotals, type SheetValues } from "@/lib/score-sheet";
import type { GuideDecompte } from "@/lib/validation/rules-guide";
import { cn } from "@/lib/utils";
import { AnimatedNumber } from "@/components/motion/animated-number";

type Player = { key: string; name: string };

type SheetProps = {
  categories: GuideDecompte;
  /** Les joueurs nommés du formulaire, dans l'ordre. */
  players: Player[];
  values: SheetValues;
  onValuesChange: (values: SheetValues) => void;
};

/** Le contenu de la feuille : un joueur à la fois, ses cases, son total. */
export function ScoreSheetPanel({ categories, players, values, onValuesChange }: SheetProps) {
  const [active, setActive] = useState<string | null>(null);
  const current = players.find((p) => p.key === active) ?? players[0];
  const ids = categories.map((c) => c.id);

  const setCell = (playerKey: string, catId: string, raw: string) =>
    onValuesChange({
      ...values,
      [playerKey]: { ...values[playerKey], [catId]: cleanCell(raw) },
    });

  if (!current) return null;
  return (
    <div className="space-y-4">
      <div role="group" aria-label="Joueur" className="flex flex-wrap gap-2">
        {players.map((p) => (
          <button
            key={p.key}
            type="button"
            aria-pressed={p.key === current.key}
            onClick={() => setActive(p.key)}
            className={cn(
              "inline-flex min-h-11 items-center gap-2 max-w-full min-w-0 rounded-lg border px-3 text-sm font-semibold transition",
              p.key === current.key
                ? "border-mustard-500 bg-mustard-100 text-mustard-900 dark:bg-mustard-900/40 dark:text-mustard-100"
                : "bg-card hover:bg-muted",
            )}
          >
            <span className="min-w-0 break-words">{p.name}</span>
            <AnimatedNumber className="tabular-nums opacity-80" value={sheetTotal(values[p.key], ids)} />
          </button>
        ))}
      </div>

      <ul className="divide-y rounded-xl border bg-card">
        {categories.map((c) => {
          const id = `case-${current.key}-${c.id}`;
          return (
            <li key={c.id} className="flex items-center gap-3 px-3 py-2">
              <label htmlFor={id} className="min-w-0 flex-1">
                <span className="block font-medium">{c.nom}</span>
                {c.aide ? <span className="block text-xs text-muted-foreground">{c.aide}</span> : null}
              </label>
              <Input
                id={id}
                inputMode="numeric"
                enterKeyHint="next"
                autoComplete="off"
                value={values[current.key]?.[c.id] ?? ""}
                onChange={(e) => setCell(current.key, c.id, e.target.value)}
                placeholder="0"
                className="h-12 w-20 text-center text-lg tabular-nums"
              />
            </li>
          );
        })}
        <li className="flex items-center justify-between px-3 py-3 font-heading text-lg font-extrabold">
          <span>Total de {current.name}</span>
          <AnimatedNumber className="tabular-nums" value={sheetTotal(values[current.key], ids)} />
        </li>
      </ul>
    </div>
  );
}

/** Les totaux de la feuille, par clé de ligne. */
export function sheetApply(categories: GuideDecompte, players: Player[], values: SheetValues) {
  return sheetTotals(values, players.map((p) => p.key), categories.map((c) => c.id));
}

export function ScoreSheetButton({
  categories,
  players,
  values,
  onValuesChange,
  onApply,
}: SheetProps & {
  /** Les totaux, par clé de ligne : à reporter dans le formulaire. */
  onApply: (totals: Record<string, number>) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        variant="outline"
        disabled={players.length === 0}
        onClick={() => setOpen(true)}
        className="w-full"
      >
        <ClipboardList aria-hidden />
        Feuille de score
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent sheet className="max-h-[90dvh]">
          <DialogHeader className="border-b px-4 py-3">
            <DialogTitle>Feuille de score</DialogTitle>
            <DialogDescription>
              Catégorie par catégorie, d&apos;après le guide des règles. Le total se calcule tout seul.
            </DialogDescription>
          </DialogHeader>

          <div className="overflow-y-auto px-4 py-4">
            <ScoreSheetPanel categories={categories} players={players} values={values} onValuesChange={onValuesChange} />
          </div>

          <div className="border-t px-4 py-3">
            <Button
              type="button"
              className="h-12 w-full text-base"
              onClick={() => {
                onApply(sheetApply(categories, players, values));
                setOpen(false);
              }}
            >
              Reporter les totaux
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
