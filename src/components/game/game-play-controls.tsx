// Contrôles interactifs du journal de parties (fiche jeu) :
//   - LogPlayButton : bouton « J'y ai joué » + dialog de saisie (date,
//     nombre de joueurs optionnel, contexte).
//   - DeletePlayButton : petite corbeille sur une partie hors soirée.
//   - PlayedBeforeButton : « j'y ai déjà joué, sans date ».
//
// Les deux vivent dans GamePlayHistory (server component) qui reste
// responsable de l'affichage ; on isole ici la seule interactivité.

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { History, Loader2, Plus, Trash2, Undo2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  PLAY_CONTEXTS,
  defaultPlayFormValues,
  type PlayFormValues,
} from "@/lib/validation/play";
import { setPlayedBeforeAction } from "@/app/(owner)/library/[id]/actions";
import { announcePlayed } from "@/components/game/played-stamp";

export type LogPlayAction = (
  gameId: string,
  input: PlayFormValues,
) => Promise<{ ok: true } | { ok: false; error: string }>;

export type DeletePlayAction = (
  playId: string,
  gameId: string,
) => Promise<{ ok: true } | { ok: false; error: string }>;

const CONTEXT_LABELS: Record<(typeof PLAY_CONTEXTS)[number], string> = {
  SOLO: "Solo",
  MAISON: "À la maison",
  EXTERIEUR: "Ailleurs",
};

/** "YYYY-MM-DD" du jour, en heure locale (pour l'input date par défaut). */
function todayLocalISODate(): string {
  const d = new Date();
  const tzOffset = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - tzOffset).toISOString().slice(0, 10);
}

export function LogPlayButton({
  gameId,
  action,
}: {
  gameId: string;
  action: LogPlayAction;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [date, setDate] = useState(todayLocalISODate);
  const [players, setPlayers] = useState("");
  const [context, setContext] =
    useState<PlayFormValues["context"]>(defaultPlayFormValues.context);

  function reset() {
    setDate(todayLocalISODate());
    setPlayers("");
    setContext(defaultPlayFormValues.context);
  }

  function submit() {
    startTransition(async () => {
      const result = await action(gameId, {
        playedAt: date,
        playersCount: players,
        context,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Partie enregistrée");
      // Le tampon « Joué ! » tombe sur la boîte de la fiche (PlayedStamp).
      announcePlayed(gameId);
      setOpen(false);
      reset();
      router.refresh();
    });
  }

  return (
    <>
      <Button
        type="button"
        size="sm"
        onClick={() => setOpen(true)}
        className="gap-1.5"
      >
        <Plus className="size-4" />
        J&apos;y ai joué
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Enregistrer une partie</DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="play-date">Quand ?</Label>
              <Input
                id="play-date"
                type="date"
                value={date}
                max={todayLocalISODate()}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="play-players">
                Joueurs{" "}
                <span className="font-normal text-muted-foreground">
                  (optionnel)
                </span>
              </Label>
              <Input
                id="play-players"
                type="number"
                inputMode="numeric"
                min={1}
                max={99}
                value={players}
                onChange={(e) => setPlayers(e.target.value)}
                placeholder="—"
              />
            </div>

            <div className="space-y-1.5">
              <span className="text-sm font-medium">Contexte</span>
              <div className="flex flex-wrap gap-2">
                {PLAY_CONTEXTS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setContext(c)}
                    aria-pressed={context === c}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-sm transition",
                      context === c
                        ? "border-transparent bg-mustard-500 font-medium text-mustard-950"
                        : "border-input bg-background text-muted-foreground hover:bg-muted",
                    )}
                  >
                    {CONTEXT_LABELS[c]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={isPending}
            >
              Annuler
            </Button>
            <Button
              type="button"
              onClick={submit}
              disabled={isPending || date === ""}
            >
              {isPending ? <Loader2 className="animate-spin" /> : null}
              Enregistrer
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function DeletePlayButton({
  playId,
  gameId,
  action,
}: {
  playId: string;
  gameId: string;
  action: DeletePlayAction;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function handleDelete() {
    startTransition(async () => {
      const result = await action(playId, gameId);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Partie retirée");
      router.refresh();
    });
  }

  return (
    <button
      type="button"
      onClick={handleDelete}
      disabled={isPending}
      aria-label="Retirer cette partie"
      className="shrink-0 rounded-md p-1.5 text-muted-foreground transition hover:bg-muted hover:text-destructive disabled:opacity-50"
    >
      {isPending ? (
        <Loader2 className="size-3.5 animate-spin" />
      ) : (
        <Trash2 className="size-3.5" />
      )}
    </button>
  );
}

/**
 * « J'y ai déjà joué, sans date » (ou l'annuler) : pour les vieux jeux
 * joués avant de tenir le journal. N'ajoute aucune partie ; le jeu cesse
 * seulement d'être « jamais sorti ». Appelle la Server Action directement :
 * elle ne sert que sur la fiche d'un jeu en collection.
 */
export function PlayedBeforeButton({
  gameId,
  playedBefore,
}: {
  gameId: string;
  playedBefore: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function toggle() {
    startTransition(async () => {
      const result = await setPlayedBeforeAction(gameId, !playedBefore);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(
        playedBefore ? "Repassé en « jamais sorti »" : "Noté : déjà joué",
      );
      router.refresh();
    });
  }

  return (
    <Button
      type="button"
      variant={playedBefore ? "ghost" : "outline"}
      size="sm"
      onClick={toggle}
      disabled={isPending}
      className="gap-1.5"
    >
      {isPending ? (
        <Loader2 className="size-4 animate-spin" />
      ) : playedBefore ? (
        <Undo2 className="size-4" />
      ) : (
        <History className="size-4" />
      )}
      {playedBefore ? "Annuler" : "J'y ai déjà joué, sans date"}
    </Button>
  );
}
