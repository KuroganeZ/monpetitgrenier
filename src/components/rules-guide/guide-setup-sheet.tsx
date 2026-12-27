// « Ta partie » : la feuille qui règle le guide sur la partie qu'on va
// jouer — combien de joueurs, quel mode, quels modules sortis de la boîte.
//
// Sur demande, depuis la fiche du jeu ou le bandeau du guide.
// Deux sorties, qui toutes deux enregistrent un réglage (la feuille ne
// revient plus d'elle-même) :
//   - « Voir mes règles » : les choix faits ici ;
//   - « Toutes les règles, sans filtre » : rien n'est grisé.
// Fermer la feuille (croix, Échap, clic à côté) garde le réglage d'avant.
//
// Au téléphone, elle monte du bas de l'écran ; dès sm, fenêtre centrée
// grâce au dialogue natif.

"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { X } from "lucide-react";
import { ChoiceGroup } from "@/components/shared/choice-group";
import { Mascot } from "@/components/shared/mascot";
import {
  modeLabel,
  NO_CONTEXT,
  type ContextOptions,
  type GuideContext,
} from "@/lib/rules-guide/context";

import {
  applyHint,
  liveDraftHint,
  liveDraftKey,
  liveDraftPlayers,
  type PartyHint,
} from "@/lib/rules-guide/party-hint";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  options: ContextOptions;
  /** Le réglage en cours, pour pré-remplir. */
  current: GuideContext;
  /** Première fois : aucun module coché d'avance (on coche ce qu'on a sorti). */
  firstTime: boolean;
  /** Le nombre de joueurs suggéré par la soirée. */
  partyHint?: PartyHint | null;
  /** Le jeu, pour lire une partie en cours sur ce téléphone (propriétaire). */
  liveGameId?: string;
  onApply: (ctx: GuideContext) => void;
};

/** Une partie en cours de ce jeu sur ce téléphone : la suggestion la plus sûre. */
function liveHint(gameId: string | undefined): PartyHint | null {
  if (!gameId) return null;
  try {
    const players = liveDraftPlayers(window.localStorage.getItem(liveDraftKey(gameId)));
    return players ? liveDraftHint(players) : null;
  } catch {
    // Stockage indisponible : pas de suggestion, rien d'autre ne change.
    return null;
  }
}

/** Le nombre à cocher d'avance et la phrase qui dit d'où il vient. */
function suggestion(
  current: GuideContext,
  choices: number[],
  partyHint: PartyHint | null | undefined,
  liveGameId: string | undefined,
): { value: string; note: string | null } {
  // Déjà réglé : on repart du réglage, sans rien suggérer.
  if (current.joueurs !== null) return { value: String(current.joueurs), note: null };
  const hint = liveHint(liveGameId) ?? partyHint ?? null;
  return hint && choices.length > 0 ? applyHint(hint, choices) : { value: "", note: null };
}

export function GuideSetupSheet({
  open,
  onOpenChange,
  options,
  current,
  firstTime,
  partyHint,
  liveGameId,
  onApply,
}: Props) {
  // Le dialogue natif gère l’inertie, Échap et le retour du focus, y compris
  // sous WebKit, sans ajouter deux boutons de garde au lecteur d’écran.
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (open) dialog?.showModal();
    else dialog?.close();
    return () => dialog?.close();
  }, [open]);
  return (
    <dialog ref={ref} aria-labelledby="setup-title" aria-describedby="setup-note"
      onCancel={() => onOpenChange(false)}
      onClick={event => { if (event.target === event.currentTarget) onOpenChange(false); }}
      className="fixed inset-0 m-auto mb-0 max-h-[92dvh] w-full max-w-full rounded-t-2xl bg-card text-foreground backdrop:bg-black/50 sm:mb-auto sm:max-w-md sm:rounded-2xl">
      <div className="relative flex max-h-[92dvh] flex-col pb-[env(safe-area-inset-bottom)]">
        <button type="button" onClick={() => onOpenChange(false)} aria-label="Fermer"
          className="absolute right-1 top-1 grid size-11 place-items-center rounded-full hover:bg-muted"><X aria-hidden /></button>
        {open ? (
          <SetupForm
            options={options}
            current={current}
            firstTime={firstTime}
            partyHint={partyHint}
            liveGameId={liveGameId}
            onApply={onApply}
          />
        ) : null}
      </div>
    </dialog>
  );
}

function SetupForm({
  options,
  current,
  firstTime,
  partyHint,
  liveGameId,
  onApply,
}: Omit<Props, "open" | "onOpenChange">) {
  // Monté à l'ouverture, dans le navigateur : le stockage local se lit ici.
  const [hinted] = useState(() => suggestion(current, options.joueurs, partyHint, liveGameId));
  const [players, setPlayers] = useState(hinted.value);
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
      <header className="flex items-center gap-3 border-b py-3 pr-12 pl-4 text-left">
        <Mascot state="chercher" size={64} className="shrink-0" />
        <div className="min-w-0">
          <h2 id="setup-title" className="font-heading text-2xl font-extrabold uppercase [font-stretch:62.5%]">
            Ta partie
          </h2>
          <p id="setup-note" className="text-sm text-muted-foreground">
            Indique ce que tu utilises pour voir les règles adaptées.
          </p>
        </div>
      </header>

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
            {hinted.note ? <p className="text-xs text-muted-foreground">{hinted.note}</p> : null}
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
                    aria-label={m.titre}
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
