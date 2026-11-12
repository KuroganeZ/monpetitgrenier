// Badge visuel pour le statut RSVP d'un participant.

import { Check, HelpCircle, MinusCircle, X } from "lucide-react";
import type { Rsvp } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

// Chaque teinte a sa paire sombre. Elles n'en avaient aucune : en mode
// sombre, la liste des invites affichait des pastilles pastel eclatantes
// decoupees d'une autre application. C'est le composant le plus lu de tout
// le parcours soiree.
const CONFIG = {
  YES: {
    label: "Oui",
    icon: Check,
    className:
      "bg-sapin-50 text-sapin-700 border-sapin-200 dark:bg-sapin-300/15 dark:text-sapin-200 dark:border-sapin-300/35",
  },
  NO: {
    label: "Non",
    icon: X,
    className:
      "bg-vermillon-50 text-vermillon-700 border-vermillon-200 dark:bg-vermillon-300/15 dark:text-vermillon-200 dark:border-vermillon-300/35",
  },
  MAYBE: {
    label: "Peut-être",
    icon: HelpCircle,
    className:
      "bg-mustard-50 text-mustard-700 border-mustard-200 dark:bg-mustard-300/15 dark:text-mustard-200 dark:border-mustard-300/35",
  },
} as const;

type Props = {
  rsvp: Rsvp | null;
  className?: string;
};

export function RsvpBadge({ rsvp, className }: Props) {
  if (!rsvp) {
    return (
      <Badge
        variant="outline"
        className={cn("gap-1 font-normal text-muted-foreground", className)}
      >
        <MinusCircle className="size-3" />
        Pas encore répondu
      </Badge>
    );
  }

  const conf = CONFIG[rsvp];
  const Icon = conf.icon;
  return (
    <Badge
      variant="outline"
      className={cn("gap-1 font-normal", conf.className, className)}
    >
      <Icon className="size-3" />
      {conf.label}
    </Badge>
  );
}
