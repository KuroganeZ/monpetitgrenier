// Badge visuel pour le statut RSVP d'un participant.

import { Check, HelpCircle, MinusCircle, X } from "lucide-react";
import type { Rsvp } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const CONFIG = {
  YES: {
    label: "Oui",
    icon: Check,
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  NO: {
    label: "Non",
    icon: X,
    className: "bg-red-50 text-red-700 border-red-200",
  },
  MAYBE: {
    label: "Peut-être",
    icon: HelpCircle,
    className: "bg-amber-50 text-amber-700 border-amber-200",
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
