"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Popover } from "@base-ui/react/popover";
import { BookmarkPlus, BookOpen, Check, ChevronDown, Dices, ArrowRight } from "lucide-react";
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
  guideHref?: string;
};

export function GameFocusControls({ gameId, gameName, focus, compact = false, guideHref }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const state = focus.play && focus.learn ? "both" : focus.play ? "play" : focus.learn ? "learn" : "none";
  const stateLabel = state === "both" ? "Jouer et apprendre" : state === "play" ? "Jouer" : state === "learn" ? "Apprendre" : "Non sélectionné";

  // The visible compact label must be part of the accessible name (WCAG 2.5.3).
  const accessibleStateLabel = compact && state === "both" ? "Les 2 : Jouer et apprendre" : stateLabel;

  function choose(intent: FocusIntent) {
    if (pending) return;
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
    <Popover.Root modal={false}>
      <Popover.Trigger
        type="button"
        data-focus-trigger
        data-focus-state={state}
        aria-label={`À explorer bientôt : ${gameName} — ${accessibleStateLabel}${guideHref ? " · Guide Griotte disponible" : ""}`}
        title={`À explorer bientôt · ${stateLabel}${guideHref ? " · Guide Griotte disponible" : ""}`}
        className={cn(
          "pointer-events-auto inline-flex min-h-11 items-center gap-1.5 rounded-xl font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          compact ? "min-w-11 justify-end p-0.5" : "w-full min-w-0 justify-start border border-input bg-card px-3 py-1.5 text-sm hover:bg-muted sm:w-auto",
        )}
      >
        {/* Un marqueur de couverture, pas une deuxième rangée de boutons.
            Sa vraie zone tactile fait 44 px ; seule la petite pastille est peinte. */}
        <span className={cn(
          "inline-flex min-w-7 items-center justify-center gap-1",
          compact && "min-h-7 rounded-full border px-1.5 text-[10px] leading-none shadow-sm",
          compact && (state === "none"
            ? "border-paper-edge bg-paper text-paper-foreground"
            : "border-mustard-300 bg-mustard-200 text-mustard-900"),
        )} aria-hidden>
          {state === "none" && <BookmarkPlus className="size-4 shrink-0" />}
          {(state === "play" || state === "both") && <Dices className="size-3.5 shrink-0" />}
          {(state === "learn" || state === "both") && <BookOpen className="size-3.5 shrink-0" />}
          {compact && state === "play" && <span>Jouer</span>}
          {compact && state === "learn" && <span>Apprendre</span>}
          {compact && state === "both" && <span>Les 2</span>}
        </span>
        {!compact && (
          <>
            <span className="min-w-0 flex-1 text-left sm:flex-none">
              <span>À explorer bientôt</span>
              {state !== "none" && <span className="block text-xs text-muted-foreground min-[430px]:inline sm:inline"><span className="hidden min-[430px]:inline"> · </span>{stateLabel}</span>}
            </span>
            <ChevronDown className="ml-auto size-4 shrink-0 sm:ml-0" aria-hidden />
          </>
        )}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner align={compact ? "end" : "start"} sideOffset={6} collisionPadding={8} className="z-50">
          <Popover.Popup
            data-focus-popup
            aria-busy={pending}
            className="w-56 max-w-[calc(100vw-1rem)] rounded-2xl border bg-card p-2 text-foreground shadow-xl outline-none"
          >
            <Popover.Title className="px-2 pt-1 text-sm font-bold">À explorer bientôt</Popover.Title>
            <Popover.Description className="line-clamp-2 px-2 pb-2 text-xs text-muted-foreground">{gameName}</Popover.Description>
            <div className="space-y-1">
              {choices.map(({ intent, label, icon: Icon }) => (
                <button
                  key={intent}
                  type="button"
                  aria-pressed={focus[intent]}
                  aria-label={`${label} bientôt : ${gameName}`}
                  aria-disabled={pending}
                  onClick={() => choose(intent)}
                  className={cn(
                    "flex min-h-11 w-full items-center gap-2 rounded-xl border px-3 text-left text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    focus[intent]
                      ? "border-primary/40 bg-muted text-foreground"
                      : "border-transparent text-foreground hover:bg-muted",
                  )}
                >
                  <Icon className="size-4 shrink-0" aria-hidden />
                  {label}
                  <span className={cn("ml-auto grid size-5 shrink-0 place-items-center rounded-md border", focus[intent] && "border-cherry bg-cherry text-white")} aria-hidden>
                    {focus[intent] && <Check className="size-3.5" strokeWidth={3} />}
                  </span>
                </button>
              ))}
            </div>
            {guideHref && (
              <Link href={guideHref} className="mt-1 flex min-h-11 items-center gap-2 rounded-xl border-t px-3 text-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <BookOpen className="size-4 shrink-0" aria-hidden />
                Guide Griotte
                <ArrowRight className="ml-auto size-4" aria-hidden />
              </Link>
            )}
            <Popover.Close className="mt-1 flex min-h-11 w-full items-center justify-center rounded-xl border-t text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              Terminé
            </Popover.Close>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
