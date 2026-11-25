// « Au hasard » dans les résultats de « Ce soir ? » : quand personne
// n'arrive à choisir, le grenier tire un jeu parmi ceux qui conviennent.
//
// Les jeux arrivent déjà préparés par le serveur (temps, raison) : ce
// composant ne fait que tirer au sort et afficher.
//
// Le tirage se voit : les boîtes défilent comme une machine à sous,
// ralentissent et s'arrêtent sur le jeu, pendant que Griotte joue du
// tambour ; puis halo, confettis, et Griotte fait la fête. Coupé si
// l'appareil demande moins d'animations.

"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Dices, RefreshCw } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { Burst } from "@/components/shared/burst";
import { Mascot } from "@/components/shared/mascot";
import { MASCOT_NAME } from "@/lib/mascot";
import { drawAnother } from "@/lib/tonight";
import { cn } from "@/lib/utils";

export type RandomPick = {
  id: string;
  name: string;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  /** « 2–4 joueurs · 45 min + ~10 min d'explication » */
  details: string;
  /** « Jamais sorti de sa boîte » */
  reason: string;
};

/** Hauteur d'une boîte dans la bobine (size-44). */
const REEL_ITEM = 176;
/** Tours complets avant de s'arrêter. */
const LOOPS = 4;
/** Durée du tirage (cf. la transition de la bobine). */
const SPIN_MS = 2300;

function reducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * La bobine : toutes les boîtes, plusieurs fois de suite. Elle part du
 * jeu précédent et tourne jusqu'au tiré, en ralentissant comme une
 * machine à sous.
 */
function Reel({
  picks,
  position,
  instant,
}: {
  picks: RandomPick[];
  position: number;
  instant: boolean;
}) {
  const strip = Array.from({ length: (LOOPS + 1) * picks.length }, (_, k) => picks[k % picks.length]);
  return (
    <div
      aria-hidden
      className={cn(
        "will-change-transform",
        !instant && "transition-transform duration-[2300ms] ease-[cubic-bezier(0.12,0.75,0.16,1)] motion-reduce:transition-none",
      )}
      style={{ transform: `translateY(-${position * REEL_ITEM}px)` }}
    >
      {strip.map((pick, k) => (
        <span key={k} className="relative block size-44">
          {(pick.imageUrl ?? pick.thumbnailUrl) ? (
            <GameImage imageUrl={pick.imageUrl} thumbnailUrl={pick.thumbnailUrl} sizes="176px" fit="contain" />
          ) : (
            <GamePlaceholder name={pick.name} className="size-full" />
          )}
        </span>
      ))}
    </div>
  );
}

export function TonightRandom({ picks }: { picks: RandomPick[] }) {
  // Le jeu tiré, la place de la bobine, et l'étape du tirage.
  const [index, setIndex] = useState<number | null>(null);
  const [position, setPosition] = useState(0);
  const [instant, setInstant] = useState(true);
  const [spinning, setSpinning] = useState(false);
  const [landings, setLandings] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const pick = index == null ? null : picks[index];

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  function draw() {
    const next = drawAnother(picks.length, index);
    timers.current.forEach(clearTimeout);
    timers.current = [];
    if (reducedMotion() || picks.length < 2) {
      setIndex(next);
      setInstant(true);
      setPosition(next);
      setSpinning(false);
      setLandings((n) => n + 1);
      return;
    }
    // La bobine revient, sans bouger, sur le jeu affiché…
    setInstant(true);
    setPosition(index ?? 0);
    setSpinning(true);
    setIndex(next);
    // …puis tourne plusieurs tours et s'arrête sur le tiré.
    timers.current.push(
      setTimeout(() => {
        setInstant(false);
        setPosition(LOOPS * picks.length + next);
      }, 40),
      setTimeout(() => {
        setSpinning(false);
        setLandings((n) => n + 1);
      }, SPIN_MS + 80),
    );
  }

  const landed = pick != null && !spinning;

  return (
    <>
      <Button type="button" variant="outline" className="w-full bg-card" onClick={draw}>
        <Dices />
        Au hasard
      </Button>

      <Dialog
        open={pick != null}
        onOpenChange={(open) => {
          if (!open) {
            timers.current.forEach(clearTimeout);
            setSpinning(false);
            setIndex(null);
          }
        }}
      >
        <DialogContent sheet>
          <DialogHeader className="border-b px-4 py-3">
            <DialogTitle>Tiré du grenier</DialogTitle>
          </DialogHeader>

          {pick ? (
            <div className="relative flex flex-col items-center gap-3 overflow-hidden px-4 py-5 text-center">
              {landed && landings > 0 ? <Burst key={landings} big pieces={16} spread={120} top="35%" /> : null}
              <div className="flex items-center gap-3">
                <span
                  key={landed ? `l-${landings}` : "spin"}
                  className={cn("inline-flex", spinning ? "mpg-drum" : "mpg-hop-in")}
                >
                  <Mascot mood={spinning ? "surprise" : "fete"} size={64} />
                </span>
                {/* La fenêtre de la bobine, fondue en haut et en bas. */}
                <span
                  key={`w-${landings}`}
                  className={cn("relative size-44 rounded-md", landed && landings > 0 && "mpg-landed")}
                >
                  <span className="relative block size-44 overflow-hidden rounded-md bg-muted shadow-box ring-1 ring-foreground/10 [mask-image:linear-gradient(transparent,black_18%,black_82%,transparent)]">
                    <Reel picks={picks} position={position} instant={instant} />
                  </span>
                </span>
                <span className="w-16" aria-hidden />
              </div>
              <div aria-live="polite" className="min-h-[4.5rem] space-y-1">
                {landed ? (
                  <>
                    <p className="animate-fade-up font-heading text-xl font-bold text-balance">{pick.name}</p>
                    <p className="animate-fade-up text-sm text-muted-foreground tabular-nums [animation-delay:80ms]">
                      {pick.details}
                    </p>
                    <p className="animate-fade-up text-sm font-medium [animation-delay:160ms]">{pick.reason}</p>
                  </>
                ) : (
                  <p className="pt-4 text-sm font-semibold text-muted-foreground">
                    {MASCOT_NAME} fouille le grenier…
                  </p>
                )}
              </div>
            </div>
          ) : null}

          <div className="flex gap-2 border-t px-4 py-3">
            {picks.length > 1 ? (
              <Button type="button" variant="outline" className="flex-1" disabled={spinning} onClick={draw}>
                <RefreshCw />
                Relancer
              </Button>
            ) : null}
            {pick ? (
              <Link
                href={`/library/${pick.id}`}
                aria-disabled={spinning}
                className={buttonVariants({ className: cn("flex-1", spinning && "pointer-events-none opacity-50") })}
              >
                Voir la fiche
              </Link>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
