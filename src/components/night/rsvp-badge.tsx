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
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-200 dark:border-emerald-900",
  },
  NO: {
    label: "Non",
    icon: X,
    className:
      "bg-red-50 text-red-700 border-red-200 dark:bg-red-950 dark:text-red-200 dark:border-red-900",
  },
  MAYBE: {
    label: "Peut-être",
    icon: HelpCircle,
    className:
      "bg-mustard-50 text-mustard-700 border-mustard-200 dark:bg-mustard-950 dark:text-mustard-200 dark:border-mustard-900",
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
