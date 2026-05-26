// Côté owner : Dialog pour saisir le score d'une partie après "Marquer joué".
//
// 4 champs, tous optionnels :
//   - Gagnant : select parmi les participants de la soirée (option vide =
//     "Coop / pas de gagnant")
//   - Score du gagnant (points) : input numérique
//   - Note (1-5) : étoiles cliquables
//   - Commentaire : textarea libre (500 caractères max)
//
// Le bouton de déclenchement affiche un mini résumé si déjà saisi
// ("🏆 Carcassonne · ★4 · 156 pts") + libellé "Modifier la partie", sinon
// "Noter la partie" sur fond outline.
//
// Choix design :
//   - On ne distingue PAS explicitement "coop" de "pas saisi" en DB
//     (winnerParticipantId reste null dans les 2 cas). Si l'owner veut
//     marquer "coop on a gagné", il met une note dans le commentaire.
//   - L'étoile cliquable affecte rating même si pas d'autre champ rempli.

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Save, Sparkles, Star, Trophy } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type ActionResult = { ok: true } | { ok: false; error: string };

type ScoreInput = {
  winnerParticipantId: string;
  winnerScore: string;
  rating: string;
  playNote: string;
};

type Props = {
  nightId: string;
  nightGameId: string;
  gameName: string;
  /** Participants éligibles comme gagnant (typiquement RSVP YES). */
  participants: Array<{ id: string; name: string }>;
  /** Valeurs courantes (vides si pas encore noté). */
  initial: ScoreInput;
  /** Vrai si au moins un champ a déjà été saisi (pour le libellé du bouton). */
  hasExistingScore: boolean;
  /** Pré-affichage compact du résumé sur le bouton de déclenchement. */
  summary: string | null;
  action: (
    nightId: string,
    nightGameId: string,
    input: ScoreInput,
  ) => Promise<ActionResult>;
};

export function NightGameScoreDialog({
  nightId,
  nightGameId,
  gameName,
  participants,
  initial,
  hasExistingScore,
  summary,
  action,
}: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [values, setValues] = useState<ScoreInput>(initial);

  // Resync quand les props initiales changent (post router.refresh).
  // Pattern "deriving state from props" recommandé par React docs.
  const initialKey = JSON.stringify(initial);
  const [lastInitialKey, setLastInitialKey] = useState(initialKey);
  if (lastInitialKey !== initialKey) {
    setLastInitialKey(initialKey);
    setValues(initial);
  }

  function handleSubmit() {
    startTransition(async () => {
      const result = await action(nightId, nightGameId, values);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Partie enregistrée");
      setOpen(false);
      router.refresh();
    });
  }

  function setRatingStar(n: number) {
    // Re-clic sur la même étoile = annule la note.
    setValues((v) => ({
      ...v,
      rating: v.rating === String(n) ? "" : String(n),
    }));
  }

  const currentRating = values.rating ? Number(values.rating) : 0;

  return (
    <>
      <Button
        type="button"
        variant={hasExistingScore ? "secondary" : "outline"}
        size="sm"
        onClick={() => setOpen(true)}
        className="w-full justify-start gap-2"
      >
        <Trophy className="size-4 shrink-0" />
        {hasExistingScore && summary ? (
          <span className="min-w-0 flex-1 truncate text-left">{summary}</span>
        ) : (
          <span className="flex-1 text-left">Noter la partie</span>
        )}
      </Button>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          // À la fermeture sans submit, on revert sur initial. Évite que
          // des modifs non sauvegardées persistent à la prochaine ouverture.
          if (!next) setValues(initial);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="size-4 text-amber-600" />
              {hasExistingScore ? "Modifier la partie" : "Noter la partie"}
            </DialogTitle>
            <DialogDescription>
              {gameName} — tous les champs sont optionnels, remplis ce qui te
              parle.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* Gagnant */}
            <div className="space-y-2">
              <Label htmlFor="winner" className="text-sm">
                Gagnant
              </Label>
              <select
                id="winner"
                value={values.winnerParticipantId}
                onChange={(e) =>
                  setValues((v) => ({
                    ...v,
                    winnerParticipantId: e.target.value,
                  }))
                }
                disabled={isPending}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">Coop / pas de gagnant</option>
                {participants.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Score chiffré (optionnel) */}
            <div className="space-y-2">
              <Label htmlFor="winnerScore" className="text-sm">
                Score du gagnant{" "}
                <span className="font-normal text-muted-foreground">
                  (points, optionnel)
                </span>
              </Label>
              <Input
                id="winnerScore"
                type="number"
                inputMode="numeric"
                min={0}
                value={values.winnerScore}
                onChange={(e) =>
                  setValues((v) => ({ ...v, winnerScore: e.target.value }))
                }
                placeholder="Ex : 156"
                disabled={isPending}
              />
            </div>

            {/* Note 1-5 étoiles */}
            <div className="space-y-2">
              <Label className="text-sm">
                Note de la partie{" "}
                <span className="font-normal text-muted-foreground">
                  (re-clic = annule)
                </span>
              </Label>
              <div
                className="inline-flex items-center gap-1"
                role="radiogroup"
                aria-label="Note de la partie"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRatingStar(n)}
                    disabled={isPending}
                    role="radio"
                    aria-checked={currentRating === n}
                    aria-label={`${n} étoile${n > 1 ? "s" : ""}`}
                    className="rounded-md p-1 transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Star
                      className={cn(
                        "size-6 transition",
                        n <= currentRating
                          ? "fill-amber-500 text-amber-500"
                          : "text-muted-foreground/40",
                      )}
                    />
                  </button>
                ))}
                {currentRating > 0 ? (
                  <span className="ml-1 text-xs text-muted-foreground">
                    {currentRating}/5
                  </span>
                ) : null}
              </div>
            </div>

            {/* Commentaire */}
            <div className="space-y-2">
              <Label htmlFor="playNote" className="text-sm">
                Commentaire{" "}
                <span className="font-normal text-muted-foreground">
                  (anecdote, contexte…)
                </span>
              </Label>
              <Textarea
                id="playNote"
                value={values.playNote}
                onChange={(e) =>
                  setValues((v) => ({ ...v, playNote: e.target.value }))
                }
                placeholder="Magnifique partie, fin serrée à 2 points près…"
                disabled={isPending}
                maxLength={500}
                rows={3}
              />
              <p className="text-right text-xs text-muted-foreground">
                {values.playNote.length}/500
              </p>
            </div>
          </div>

          <DialogFooter>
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
              onClick={handleSubmit}
              disabled={isPending}
            >
              {isPending ? <Loader2 className="animate-spin" /> : <Save />}
              Enregistrer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
