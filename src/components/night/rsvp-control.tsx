// Contrôle RSVP interactif pour un invité.
//
// - 3 boutons exclusifs : Oui / Peut-être / Non
// - Si non ou peut-être : un champ "date alternative" optionnel apparaît
// - Si la soirée est terminée : tout est désactivé

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, HelpCircle, Loader2, Save, X } from "lucide-react";
import type { Rsvp } from "@prisma/client";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { dateToLocalInput } from "@/lib/format-date";

type ActionResult = { ok: true } | { ok: false; error: string };

type Props = {
  shareCode: string;
  isOver: boolean;
  initialRsvp: Rsvp | null;
  initialAlternativeDate: Date | null;
  setRsvpAction: (shareCode: string, rsvp: Rsvp) => Promise<ActionResult>;
  setAlternativeDateAction: (
    shareCode: string,
    isoDate: string | null,
  ) => Promise<ActionResult>;
};

const RSVP_BUTTONS: Array<{
  value: Rsvp;
  label: string;
  icon: typeof Check;
  selectedClass: string;
}> = [
  {
    value: "YES",
    label: "Oui",
    icon: Check,
    selectedClass:
      "bg-sapin-600 hover:bg-sapin-700 text-white border-sapin-600",
  },
  {
    value: "MAYBE",
    label: "Peut-être",
    icon: HelpCircle,
    selectedClass:
      "bg-mustard-400 hover:bg-mustard-500 text-ink border-mustard-400",
  },
  {
    value: "NO",
    label: "Non",
    icon: X,
    selectedClass: "bg-vermillon-600 hover:bg-vermillon-700 text-white border-vermillon-600",
  },
];

export function RsvpControl({
  shareCode,
  isOver,
  initialRsvp,
  initialAlternativeDate,
  setRsvpAction,
  setAlternativeDateAction,
}: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  // Quel bouton RSVP est en cours d'enregistrement (pour afficher le spinner
  // sur le bon bouton, pas juste un spinner global).
  const [pendingRsvp, setPendingRsvp] = useState<Rsvp | null>(null);

  const initialDateInput = initialAlternativeDate
    ? dateToLocalInput(initialAlternativeDate)
    : "";
  const [dateInput, setDateInput] = useState(initialDateInput);
  const [isSavingDate, startSavingDate] = useTransition();

  // Resynchronise le champ date si le serveur la modifie (après un
  // revalidate). Pattern « dériver l'état des props » recommandé par React
  // (https://react.dev/reference/react/useState#storing-information-from-previous-renders)
  // — plus de useEffect qui appelle setState (cascade de renders).
  const [lastInitialDate, setLastInitialDate] = useState(initialDateInput);
  if (lastInitialDate !== initialDateInput) {
    setLastInitialDate(initialDateInput);
    setDateInput(initialDateInput);
  }

  function handleSelect(rsvp: Rsvp) {
    if (rsvp === initialRsvp) return;
    setPendingRsvp(rsvp);
    startTransition(async () => {
      const result = await setRsvpAction(shareCode, rsvp);
      setPendingRsvp(null);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      router.refresh();
    });
  }

  function handleSaveDate() {
    startSavingDate(async () => {
      const iso = dateInput === "" ? null : new Date(dateInput).toISOString();
      const result = await setAlternativeDateAction(shareCode, iso);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success(iso ? "Date alternative enregistrée" : "Date alternative retirée");
      router.refresh();
    });
  }

  function handleClearDate() {
    setDateInput("");
    startSavingDate(async () => {
      const result = await setAlternativeDateAction(shareCode, null);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      toast.success("Date alternative retirée");
      router.refresh();
    });
  }

  const showAltDate = initialRsvp === "NO" || initialRsvp === "MAYBE";
  const dateChanged = dateInput !== initialDateInput;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {RSVP_BUTTONS.map(({ value, label, icon: Icon, selectedClass }) => {
          const isSelected = initialRsvp === value;
          const isThisPending = pendingRsvp === value;
          return (
            <Button
              key={value}
              type="button"
              variant={isSelected ? "default" : "outline"}
              size="lg"
              disabled={isOver || isPending}
              // Bouton bascule : un lecteur d'écran annonce lequel est
              // choisi, ce que la seule couleur ne dit pas.
              aria-pressed={isSelected}
              onClick={() => handleSelect(value)}
              className={cn(isSelected && selectedClass)}
            >
              {isThisPending ? (
                <Loader2 className="animate-spin" />
              ) : (
                <Icon />
              )}
              {label}
            </Button>
          );
        })}
      </div>

      {isOver ? null : showAltDate ? (
        <div className="space-y-2 rounded-lg border border-dashed bg-muted/40 p-4">
          <Label htmlFor="alternativeDate" className="text-sm">
            Propose une date qui te conviendrait mieux (optionnel)
          </Label>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              id="alternativeDate"
              type="datetime-local"
              value={dateInput}
              onChange={(e) => setDateInput(e.target.value)}
              disabled={isSavingDate}
              className="max-w-xs"
            />
            <Button
              type="button"
              size="default"
              onClick={handleSaveDate}
              disabled={isSavingDate || !dateChanged || dateInput === ""}
            >
              {isSavingDate ? (
                <Loader2 className="animate-spin" />
              ) : (
                <Save />
              )}
              Enregistrer
            </Button>
            {initialAlternativeDate ? (
              <Button
                type="button"
                variant="ghost"
                size="default"
                onClick={handleClearDate}
                disabled={isSavingDate}
              >
                Retirer
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
