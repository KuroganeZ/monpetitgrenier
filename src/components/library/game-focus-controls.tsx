"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, Check, Dices } from "lucide-react";
import { toast } from "sonner";
import { setGameFocusAction } from "@/app/(owner)/library/[id]/focus-actions";
import { type FocusIntent, type FocusState } from "@/lib/game-focus";
import { cn } from "@/lib/utils";

const choices = [
  { intent: "play", label: "Jouer", icon: Dices },
  { intent: "learn", label: "Apprendre", icon: BookOpen },
] as const;

type Props = {
  gameId: string;
  gameName: string;
  focus: FocusState;
  compact?: boolean;
};

export function GameFocusControls({ gameId, gameName, focus, compact = false }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function choose(intent: FocusIntent) {
    const active = !focus[intent];
    startTransition(async () => {
      const result = await setGameFocusAction({ gameId, intent, active });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div role="group" aria-label={`À explorer bientôt : ${gameName}`} className={cn("flex gap-1", !compact && "flex-wrap items-center gap-2")}>
      {!compact && <span className="text-sm font-bold text-muted-foreground">À explorer bientôt</span>}
      {choices.map(({ intent, label, icon: Icon }) => (
        <button
          key={intent}
          type="button"
          aria-pressed={focus[intent]}
          aria-label={`${label} bientôt : ${gameName}`}
          disabled={pending}
          onClick={() => choose(intent)}
          className={cn(
            "inline-flex min-h-11 items-center justify-center gap-1 rounded-xl border font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60",
            compact ? "min-w-0 flex-1 px-1 text-[11px] leading-tight sm:px-2 sm:text-xs" : "px-3 text-sm",
            focus[intent]
              ? "border-cherry bg-cherry text-white"
              : "border-border bg-card text-muted-foreground hover:text-foreground hover:border-foreground/40",
          )}
        >
          {focus[intent] ? <Check className={cn("size-3.5 shrink-0", compact && "hidden sm:block")} aria-hidden /> : <Icon className={cn("size-4 shrink-0", compact && "hidden sm:block")} aria-hidden />}
          {label}
        </button>
      ))}
    </div>
  );
}
