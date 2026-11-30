// « Ta partie » : la feuille qui règle le guide sur la partie qu'on va
// jouer — combien de joueurs, quel mode, quels modules sortis de la boîte.
//
// Elle s'ouvre d'elle-même à la première visite d'un guide qui a quelque
// chose à filtrer, et à la demande (« Régler ma partie » sur la fiche du
// jeu). Ensuite, la barre « Ma partie » sert à changer à la volée.
//
// Deux sorties, qui toutes deux enregistrent un réglage (la feuille ne
// revient plus d'elle-même) :
//   - « Voir mes règles » : les choix faits ici ;
//   - « Toutes les règles, sans filtre » : rien n'est grisé.
// Fermer la feuille (croix, Échap, clic à côté) garde le réglage d'avant.
//
// Au téléphone, elle monte du bas de l'écran ; dès sm, fenêtre centrée
// (DialogContent `sheet`).

"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ChoiceGroup } from "@/components/shared/choice-group";
import { Mascot } from "@/components/shared/mascot";
import {
  modeLabel,
  NO_CONTEXT,
  type ContextOptions,
  type GuideContext,
} from "@/lib/rules-guide/context";
import { MASCOT_NAME } from "@/lib/mascot";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  options: ContextOptions;
  /** Le réglage en cours, pour pré-remplir. */
  current: GuideContext;
  /** Première fois : aucun module coché d'avance (on coche ce qu'on a sorti). */
  firstTime: boolean;
  onApply: (ctx: GuideContext) => void;
};

export function GuideSetupSheet({ open, onOpenChange, options, current, firstTime, onApply }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent sheet className="max-h-[90dvh]">
        {/* Remonté à chaque ouverture : les choix repartent du réglage en cours. */}
        {open ? (
          <SetupForm options={options} current={current} firstTime={firstTime} onApply={onApply} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function SetupForm({
  options,
  current,
  firstTime,
  onApply,
}: Omit<Props, "open" | "onOpenChange">) {
  const [players, setPlayers] = useState(current.joueurs !== null ? String(current.joueurs) : "");
  const [mode, setMode] = useState(current.mode ?? "");
  const [modules, setModules] = useState<string[]>(
    current.modules ?? (firstTime ? [] : options.modules.map((m) => m.id)),
  );

  const toggle = (id: string) =>
    setModules((list) => (list.includes(id) ? list.filter((m) => m !== id) : [...list, id]));

  const submit = () =>
    onApply({
      joueurs: players ? Number(players) : null,
      mode: mode || null,
      modules: options.modules.length > 0 ? modules : null,
    });

  return (
    <>
      <DialogHeader className="flex-row items-center gap-3 border-b px-4 py-3 text-left">
        <Mascot mood="loupe" size={56} className="shrink-0" />
        <div className="min-w-0">
          <DialogTitle className="font-heading text-2xl font-extrabold uppercase [font-stretch:62.5%]">
            Ta partie
          </DialogTitle>
          <DialogDescription>
            {MASCOT_NAME} te montre d&apos;abord les règles qui comptent pour elle.
          </DialogDescription>
        </div>
      </DialogHeader>

      <div className="space-y-5 overflow-y-auto px-4 py-4">
        {options.joueurs.length > 1 ? (
          <Question title="Combien de joueurs ?">
            <ChoiceGroup
              label="Nombre de joueurs"
              value={players}
              options={options.joueurs.map((n) => ({ value: String(n), label: String(n) }))}
              onChange={setPlayers}
              className="grid-cols-4"
              itemClassName="h-12 text-base"
            />
          </Question>
        ) : null}
        {options.modes.length > 0 ? (
          <Question title="Quel mode ?">
            <ChoiceGroup
              label="Mode de jeu"
              value={mode}
              options={options.modes.map((m) => ({ value: m, label: modeLabel(m) }))}
              onChange={setMode}
              className="grid-cols-2"
              itemClassName="h-12 text-base"
            />
          </Question>
        ) : null}
        {options.modules.length > 0 ? (
          <Question title="Modules sortis">
            <div className="flex flex-col gap-2">
              {options.modules.map((m) => (
                <label
                  key={m.id}
                  className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border bg-card px-3 has-checked:border-mustard-500 has-checked:bg-mustard-100 dark:has-checked:bg-mustard-900/40"
                >
                  <input
                    type="checkbox"
                    checked={modules.includes(m.id)}
                    onChange={() => toggle(m.id)}
                    className="size-5 accent-primary"
                  />
                  <span className="font-medium">{m.titre}</span>
                </label>
              ))}
              <p className="text-xs text-muted-foreground">Le jeu de base est toujours compté.</p>
            </div>
          </Question>
        ) : null}
      </div>

      <div className="flex flex-col gap-1 border-t px-4 py-3">
        <Button type="button" onClick={submit} className="h-12 w-full text-base">
          Voir mes règles
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={() => onApply(NO_CONTEXT)}
          className="h-11 w-full underline underline-offset-4"
        >
          Toutes les règles, sans filtre
        </Button>
      </div>
    </>
  );
}

function Question({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-2">
      <legend className="pb-1 font-heading text-sm font-bold">{title}</legend>
      {children}
    </fieldset>
  );
}
