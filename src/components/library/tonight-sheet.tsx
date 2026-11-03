// « Ce soir ? » : les questions, dans un panneau qui monte du bas.
//
// Ce n'est plus une page à part, loin des boîtes de jeux : on répond
// (combien, combien de temps, quel niveau, quelle envie) et la ludothèque
// se trie sous nos yeux. La réponse part dans l'adresse (tonightHref) : le
// bouton Précédent ramène à la collection, et un lien partagé rejoue la
// même recherche.

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ChoiceGroup } from "@/components/shared/choice-group";
import {
  TONIGHT_ENVIES,
  TONIGHT_MOODS,
  TONIGHT_TIMES,
  tonightHref,
  type Envie,
  type Mood,
  type TonightQuery,
} from "@/lib/tonight";

const PLAYER_OPTIONS = ["1", "2", "3", "4", "5", "6", "7", "8"].map((v) => ({
  value: v,
  label: v,
}));

type Props = {
  /** La requête en cours, pour pré-remplir quand on la modifie. */
  initial: TonightQuery | null;
  /** Le nombre de joueurs le plus fréquent dans le journal. */
  defaultPlayers: number | null;
  /** Ouvert d'emblée (on arrive par l'ancienne page « Ce soir ? »). */
  defaultOpen?: boolean;
  /** « cta » : le grand bouton de la ludothèque ; « edit » : « Modifier ». */
  variant: "cta" | "edit";
};

export function TonightSheet({
  initial,
  defaultPlayers,
  defaultOpen = false,
  variant,
}: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(defaultOpen);
  const [players, setPlayers] = useState(
    String(Math.min(initial?.players ?? defaultPlayers ?? 4, 8)),
  );
  const [time, setTime] = useState(
    initial?.maxMinutes != null ? String(initial.maxMinutes) : "tous",
  );
  const [mood, setMood] = useState<Mood>(initial?.mood ?? "tous");
  const [envie, setEnvie] = useState<Envie>(initial?.envie ?? "tous");

  function handleOpenChange(next: boolean) {
    setOpen(next);
    // Arrivé par /?soir=1 sans réponse puis refermé : on rend à la
    // ludothèque son adresse normale, pour qu'un rechargement ne rouvre
    // pas le panneau.
    if (!next && !initial && defaultOpen) router.replace("/", { scroll: false });
  }

  function submit() {
    setOpen(false);
    router.push(
      tonightHref({
        players: Number(players),
        maxMinutes: time === "tous" ? null : Number(time),
        mood,
        envie,
      }),
    );
  }

  return (
    <>
      {variant === "cta" ? (
        // Compact : il partage sa ligne avec le billet de la prochaine
        // soirée.
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group flex min-h-14 w-full min-w-0 items-center gap-2.5 rounded-xl border-2 border-ink bg-card px-2.5 py-2 text-left transition-transform motion-safe:active:scale-[0.98] dark:border-foreground/20"
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Sparkles className="size-4" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-heading text-sm font-bold">
              Ce soir ?
            </span>
            <span className="block truncate text-xs text-muted-foreground">
              Trier mes jeux
            </span>
          </span>
          <ArrowRight
            className="size-4 shrink-0 text-muted-foreground transition md:group-hover:translate-x-1"
            aria-hidden
          />
        </button>
      ) : (
        <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
          Modifier
        </Button>
      )}

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent sheet className="max-h-[90dvh]">
          <DialogHeader className="border-b px-4 py-3">
            <DialogTitle>Ce soir ?</DialogTitle>
          </DialogHeader>

          <div className="space-y-5 overflow-y-auto px-4 py-4">
            <Question title="On est combien ?">
              <ChoiceGroup
                label="Nombre de joueurs"
                value={players}
                options={PLAYER_OPTIONS}
                onChange={setPlayers}
                className="grid-cols-4"
              />
            </Question>
            <Question title="On a combien de temps ?">
              <ChoiceGroup
                label="Temps disponible"
                value={time}
                options={TONIGHT_TIMES}
                onChange={setTime}
              />
            </Question>
            <Question title="Quel niveau ?">
              <ChoiceGroup
                label="Niveau de complexité"
                value={mood}
                options={TONIGHT_MOODS}
                onChange={setMood}
                className="grid-cols-2"
              />
            </Question>
            <Question title="Plutôt…">
              <ChoiceGroup
                label="Envie"
                value={envie}
                options={TONIGHT_ENVIES}
                onChange={setEnvie}
              />
            </Question>
          </div>

          <div className="border-t px-4 py-3">
            <Button type="button" onClick={submit} className="w-full">
              Trier mes jeux
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function Question({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="pb-1 font-heading text-sm font-bold">{title}</legend>
      {children}
    </fieldset>
  );
}
