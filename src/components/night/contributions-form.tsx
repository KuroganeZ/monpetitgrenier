// Formulaire des contributions d'un invité (nourriture + boisson).
//
// Anciennement aussi : un champ texte libre "Un jeu à proposer ?". Il a
// été remplacé par GuestProposeGameDialog qui permet de piocher un vrai
// jeu de la bibliothèque (et de créer un NightGame votable). Le champ
// DB Participant.proposedGameName est conservé pour ne pas perdre les
// données historiques mais n'est plus exposé en UI.
//
// - 2 inputs texte optionnels
// - Bouton "Enregistrer" actif uniquement quand quelque chose a changé
// - Spinner Loader2 pendant la transition
// - Toast succès/erreur

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { GlassWater, Loader2, Save, UtensilsCrossed } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { SetContributionsInput } from "@/lib/validation/participant";

type ActionResult = { ok: true } | { ok: false; error: string };

type Props = {
  shareCode: string;
  initial: SetContributionsInput;
  disabled?: boolean;
  action: (
    shareCode: string,
    input: SetContributionsInput,
  ) => Promise<ActionResult>;
};

export function ContributionsForm({
  shareCode,
  initial,
  disabled = false,
  action,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [values, setValues] = useState<SetContributionsInput>(initial);

  // Resynchronise quand le serveur change (router.refresh / polling).
  // On compare via JSON pour rester simple.
  const initialKey = JSON.stringify(initial);
  const [lastInitialKey, setLastInitialKey] = useState(initialKey);
  if (lastInitialKey !== initialKey) {
    setLastInitialKey(initialKey);
    setValues(initial);
  }

  const dirty =
    values.foodContribution !== initial.foodContribution ||
    values.drinkContribution !== initial.drinkContribution;

  function handleSubmit() {
    startTransition(async () => {
      const result = await action(shareCode, values);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Contributions enregistrées");
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label
          htmlFor="foodContribution"
          className="flex items-center gap-2 text-sm"
        >
          <UtensilsCrossed className="size-4 text-muted-foreground" />
          À manger
        </Label>
        <Input
          id="foodContribution"
          value={values.foodContribution}
          onChange={(e) =>
            setValues((v) => ({ ...v, foodContribution: e.target.value }))
          }
          placeholder="Ex : chips, fromage, dessert..."
          disabled={disabled || isPending}
          maxLength={200}
        />
      </div>

      <div className="space-y-2">
        <Label
          htmlFor="drinkContribution"
          className="flex items-center gap-2 text-sm"
        >
          <GlassWater className="size-4 text-muted-foreground" />
          À boire
        </Label>
        <Input
          id="drinkContribution"
          value={values.drinkContribution}
          onChange={(e) =>
            setValues((v) => ({ ...v, drinkContribution: e.target.value }))
          }
          placeholder="Ex : 2 bouteilles de rouge, sodas..."
          disabled={disabled || isPending}
          maxLength={200}
        />
      </div>

      {!disabled ? (
        <Button
          type="button"
          onClick={handleSubmit}
          disabled={!dirty || isPending}
          size="default"
        >
          {isPending ? <Loader2 className="animate-spin" /> : <Save />}
          Enregistrer
        </Button>
      ) : null}
    </div>
  );
}
