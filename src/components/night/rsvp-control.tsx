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

import { Burst } from "@/components/shared/burst";
import { Mascot } from "@/components/shared/mascot";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { dateToLocalInput } from "@/lib/format-date";
import type { MascotMood } from "@/lib/mascot";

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
      "bg-sapin-600 hover:bg-sapin-700 text-white border-sapin-600 [--btn-edge:var(--color-sapin-800)]",
  },
  {
    value: "MAYBE",
    label: "Peut-être",
    icon: HelpCircle,
    selectedClass:
      "bg-mustard-400 hover:bg-mustard-500 text-ink border-mustard-400 [--btn-edge:var(--color-mustard-600)]",
  },
  {
    value: "NO",
    label: "Non",
    icon: X,
    selectedClass: "bg-vermillon-600 hover:bg-vermillon-700 text-white border-vermillon-600 [--btn-edge:var(--color-vermillon-800)]",
  },
];

/**
 * Griotte répond quand on vient de choisir (pas au chargement de la page) :
 * elle bondit dans une bulle, et « Oui » fait jaillir des étincelles.
 */
const REACTIONS: Record<Rsvp, { mood: MascotMood; text: string; tone: string }> = {
  YES: {
    mood: "joie",
    text: "Génial ! On te garde une chaise.",
    tone: "bg-sapin-50 text-sapin-800 dark:bg-sapin-300/15 dark:text-sapin-100",
  },
  MAYBE: {
    mood: "reflexion",
    text: "On croise les doigts pour toi !",
    tone: "bg-mustard-50 text-mustard-900 dark:bg-mustard-300/15 dark:text-mustard-100",
  },
  NO: {
    mood: "dodo",
    text: "Dommage… La prochaine fois !",
    tone: "bg-vermillon-50 text-vermillon-800 dark:bg-vermillon-300/15 dark:text-vermillon-100",
  },
};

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
  // La dernière réponse donnée ici, et combien de fois : sert de clé pour
  // rejouer le bond de Griotte à chaque nouveau choix.
  const [reaction, setReaction] = useState<{ rsvp: Rsvp; beat: number } | null>(null);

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
      setReaction((r) => ({ rsvp, beat: (r?.beat ?? 0) + 1 }));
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
          const sparkles = value === "YES" && reaction?.rsvp === "YES";
          return (
            <span key={value} className="relative inline-flex">
              <Button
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
              {sparkles ? <Burst key={reaction.beat} /> : null}
            </span>
          );
        })}
      </div>

      {reaction && initialRsvp === reaction.rsvp ? (
        <div key={reaction.beat} className="flex items-end gap-2.5" role="status">
          <span className="mpg-hop-in inline-flex">
            <Mascot mood={REACTIONS[reaction.rsvp].mood} size={60} />
          </span>
          <p
            className={cn(
              "mpg-bubble-in relative mb-2 rounded-2xl px-3 py-2 text-sm font-semibold",
              REACTIONS[reaction.rsvp].tone,
            )}
          >
            {REACTIONS[reaction.rsvp].text}
          </p>
        </div>
      ) : null}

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
