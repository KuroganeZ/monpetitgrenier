// Côté owner : Dialog pour saisir le score d'une partie après "Marquer joué".
//
// 4 zones, toutes optionnelles :
//   - Gagnant : select parmi les participants de la soirée (option vide =
//     "Coop / pas de gagnant")
//   - Score par joueur (points) : une ligne par participant avec input
//     numérique optionnel — chaque case vide = pas de score pour ce joueur
//   - Note (1-5) : étoiles cliquables
//   - Commentaire : textarea libre (500 caractères max)
//
// Le bouton de déclenchement affiche un mini résumé si déjà saisi
// ("🏆 Alice · ★4 · 156 pts") + libellé "Modifier la partie", sinon
// "Noter la partie" sur fond outline.
//
// Choix design :
//   - On ne distingue PAS explicitement "coop" de "pas saisi" en DB
//     (winnerParticipantId reste null dans les 2 cas). Si l'owner veut
//     marquer "coop on a gagné", il met une note dans le commentaire.
//   - Le score du gagnant n'est PAS auto-déduit du select : c'est saisi
//     dans la ligne du joueur correspondant (cohérent avec jeux où le
//     gagnant n'a pas forcément le plus de points, ex: golf).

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PlayerAvatar } from "@/components/player/player-avatar";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type ActionResult = { ok: true } | { ok: false; error: string };

type ScoreInput = {
  winnerParticipantId: string;
  rating: string;
  playNote: string;
  /** Dict { participantId: scoreStr }. "" = pas de score pour ce joueur. */
  playerScores: Record<string, string>;
};

type Props = {
  nightId: string;
  nightGameId: string;
  gameName: string;
  /** Participants éligibles comme gagnant ET pour la saisie des scores. */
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
              <Sparkles className="size-4 text-mustard-600" />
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
              {/* « Pas de gagnant » vaut null côté Select (cf. les filtres
                  de la bibliothèque) et "" côté formulaire. */}
              <Select
                value={values.winnerParticipantId || null}
                onValueChange={(v) =>
                  setValues((prev) => ({
                    ...prev,
                    winnerParticipantId: (v as string | null) ?? "",
                  }))
                }
                disabled={isPending}
                items={[
                  { value: null, label: "Coop / pas de gagnant" },
                  ...participants.map((p) => ({ value: p.id, label: p.name })),
                ]}
              >
                <SelectTrigger id="winner" className="w-full">
                  <SelectValue placeholder="Coop / pas de gagnant" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={null}>Coop / pas de gagnant</SelectItem>
                  {participants.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      <PlayerAvatar name={p.name} size={20} />
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Scores par joueur (tous optionnels). Affiché uniquement
                s'il y a des participants éligibles, sinon on cache toute
                la section. */}
            {participants.length > 0 ? (
              <div className="space-y-2">
                <Label className="text-sm">
                  Points par joueur{" "}
                  <span className="font-normal text-muted-foreground">
                    (optionnel, laisser vide si pas de score)
                  </span>
                </Label>
                <div className="space-y-1.5 rounded-md border bg-muted/30 p-2">
                  {participants.map((p) => {
                    const isWinner = values.winnerParticipantId === p.id;
                    return (
                      <div
                        key={p.id}
                        className="flex items-center gap-2"
                      >
                        <span
                          className={cn(
                            "flex min-w-0 flex-1 items-center gap-1 truncate text-sm",
                            isWinner && "font-medium",
                          )}
                        >
                          {isWinner ? (
                            <Trophy
                              className="size-3.5 shrink-0 text-mustard-600"
                              aria-label="Gagnant"
                            />
                          ) : null}
                          <span className="truncate">{p.name}</span>
                        </span>
                        <Input
                          type="number"
                          inputMode="numeric"
                          value={values.playerScores[p.id] ?? ""}
                          onChange={(e) =>
                            setValues((v) => ({
                              ...v,
                              playerScores: {
                                ...v.playerScores,
                                [p.id]: e.target.value,
                              },
                            }))
                          }
                          placeholder="—"
                          disabled={isPending}
                          aria-label={`Score de ${p.name}`}
                          className="h-8 w-24 text-right"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}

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
                          ? "fill-mustard-500 text-mustard-500"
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
