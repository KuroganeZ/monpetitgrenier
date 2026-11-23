// Sondage de date, côté invité : Oui / Si besoin / Non pour chaque date.
//
// La réponse s'affiche tout de suite et part en arrière-plan : on répond à
// plusieurs dates d'affilée, sans attendre entre chaque.

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Rsvp } from "@prisma/client";
import { Check, HelpCircle, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ActionResult = { ok: true } | { ok: false; error: string };

export type DatePollFormOption = {
  id: string;
  /** « Samedi 5 décembre à 19 h 30 » */
  label: string;
  answer: Rsvp | null;
  yes: number;
  maybe: number;
};

type Props = {
  shareCode: string;
  options: DatePollFormOption[];
  disabled: boolean;
  action: (shareCode: string, input: unknown) => Promise<ActionResult>;
};

const ANSWERS: Array<{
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
    label: "Si besoin",
    icon: HelpCircle,
    selectedClass:
      "bg-mustard-400 hover:bg-mustard-500 text-ink border-mustard-400",
  },
  {
    value: "NO",
    label: "Non",
    icon: X,
    selectedClass:
      "bg-vermillon-600 hover:bg-vermillon-700 text-white border-vermillon-600",
  },
];

export function DatePollForm({ shareCode, options, disabled, action }: Props) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  // Seulement ce qui vient d'être touché : le reste suit le serveur.
  const [touched, setTouched] = useState<Record<string, Rsvp>>({});

  function answer(optionId: string, value: Rsvp, previous: Rsvp | null) {
    if (value === previous) return;
    setTouched((prev) => ({ ...prev, [optionId]: value }));
    startTransition(async () => {
      const result = await action(shareCode, { optionId, answer: value });
      if (!result.ok) {
        toast.error(result.error);
        setTouched((prev) => {
          const next = { ...prev };
          delete next[optionId];
          return next;
        });
        return;
      }
      router.refresh();
    });
  }

  return (
    <ul className="flex flex-col gap-4">
      {options.map((option) => {
        const current = touched[option.id] ?? option.answer;
        const hasVotes = option.yes + option.maybe > 0;
        return (
          <li key={option.id} className="space-y-2">
            <div>
              <p className="font-medium">{option.label}</p>
              {hasVotes ? (
                <p className="text-xs text-muted-foreground tabular-nums">
                  {option.yes} oui
                  {option.maybe > 0 ? ` · ${option.maybe} si besoin` : ""}
                </p>
              ) : null}
            </div>
            <div
              role="group"
              aria-label={option.label}
              className="grid grid-cols-3 gap-2"
            >
              {ANSWERS.map((item) => {
                const selected = current === item.value;
                return (
                  <Button
                    key={item.value}
                    type="button"
                    // « default » quand c'est choisi : la variante outline impose
                    // son propre fond en sombre, et le choix ne se voyait plus.
                    variant={selected ? "default" : "outline"}
                    disabled={disabled}
                    aria-pressed={selected}
                    className={cn(
                      "min-h-11 w-full",
                      selected ? item.selectedClass : "bg-card",
                    )}
                    onClick={() => answer(option.id, item.value, current)}
                  >
                    <item.icon />
                    {item.label}
                  </Button>
                );
              })}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
