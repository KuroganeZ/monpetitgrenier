// « Qui commence ? » : plein écran, chacun pose un doigt, et après 2 s
// sans nouveau doigt, le grenier en désigne un.
//
// Sur ordinateur, pas de multi-touch : chaque clic pose un pion, un clic
// sur un pion le retire. Si les prénoms sont connus (partie en cours), on
// peut aussi tirer parmi eux.
//
// Rien n'est enregistré : l'état vit dans le panneau et disparaît avec lui.

"use client";

import { useEffect, useRef, useState } from "react";
import type { PointerEvent, ReactNode } from "react";
import { Dices, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { PlayerAvatar } from "@/components/player/player-avatar";
import { cn } from "@/lib/utils";

/** Le temps sans nouveau doigt avant de désigner. */
const WAIT_MS = 2000;
/** Rayon d'un pion (size-24), pour le retirer d'un clic. */
const TOKEN_RADIUS = 48;

const COLORS = [
  "bg-mustard-500",
  "bg-sapin-500",
  "bg-prune-500",
  "bg-ardoise-500",
  "bg-vermillon-500",
];

type Token = {
  key: number;
  /** null pour un pion posé à la souris : il reste une fois le clic fini. */
  pointerId: number | null;
  x: number;
  y: number;
  color: number;
};

function firstFreeColor(tokens: Token[]): number {
  const free = COLORS.findIndex((_, i) => !tokens.some((t) => t.color === i));
  return free === -1 ? tokens.length % COLORS.length : free;
}

function WhoStartsPanel({ names }: { names: string[] }) {
  const [tokens, setTokens] = useState<Token[]>([]);
  const [winner, setWinner] = useState<number | null>(null);
  const [drawn, setDrawn] = useState<string | null>(null);
  const nextKey = useRef(0);

  // Seule l'arrivée ou le départ d'un doigt relance l'attente : un doigt
  // posé tremble toujours un peu, il ne faut pas compter ça.
  const fingers = tokens.map((t) => t.key).join(",");

  useEffect(() => {
    const keys = fingers ? fingers.split(",").map(Number) : [];
    if (winner != null || keys.length < 2) return;
    const timer = setTimeout(() => {
      setWinner(keys[Math.floor(Math.random() * keys.length)]);
      navigator.vibrate?.(60);
    }, WAIT_MS);
    return () => clearTimeout(timer);
  }, [fingers, winner]);

  function place(e: PointerEvent<HTMLDivElement>) {
    if (winner != null) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const mouse = e.pointerType === "mouse";
    if (mouse) {
      if (e.button !== 0) return;
      const hit = tokens.find(
        (t) => Math.hypot(t.x - x, t.y - y) < TOKEN_RADIUS,
      );
      if (hit) {
        setTokens(tokens.filter((t) => t !== hit));
        return;
      }
    }
    const key = nextKey.current++;
    const pointerId = mouse ? null : e.pointerId;
    setTokens((prev) => [
      ...prev,
      { key, pointerId, x, y, color: firstFreeColor(prev) },
    ]);
  }

  function follow(e: PointerEvent<HTMLDivElement>) {
    if (winner != null) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    setTokens((prev) =>
      prev.map((t) => (t.pointerId === e.pointerId ? { ...t, x, y } : t)),
    );
  }

  function lift(e: PointerEvent<HTMLDivElement>) {
    if (winner != null) return;
    setTokens((prev) => prev.filter((t) => t.pointerId !== e.pointerId));
  }

  function drawName() {
    const others = names.filter((n) => n !== drawn);
    setDrawn(others[Math.floor(Math.random() * others.length)]);
  }

  function restart() {
    setWinner(null);
    setTokens([]);
  }

  let message: ReactNode;
  if (winner != null) message = "Celui-ci commence !";
  else if (tokens.length >= 2) message = "Le grenier choisit…";
  else if (tokens.length === 1) message = "Il en faut au moins un autre…";
  else {
    message = (
      <>
        <span className="pointer-coarse:hidden">
          Clique une fois par joueur
        </span>
        <span className="hidden pointer-coarse:inline">
          Posez chacun un doigt sur l&apos;écran
        </span>
      </>
    );
  }

  return (
    <>
      <div className="flex items-center justify-between border-b py-1 pr-2 pl-4 pt-[max(0.25rem,env(safe-area-inset-top))]">
        <DialogTitle className="text-lg font-bold">Qui commence ?</DialogTitle>
        <DialogClose
          render={
            <Button
              variant="ghost"
              size="icon"
              className="size-11"
              aria-label="Fermer"
            />
          }
        >
          <X />
        </DialogClose>
      </div>

      {drawn ? (
        <div
          role="status"
          className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 p-6 text-center"
        >
          <PlayerAvatar name={drawn} size={120} />
          <p className="font-heading text-3xl font-bold text-balance">
            {drawn} commence !
          </p>
        </div>
      ) : (
        <div
          data-testid="who-starts-zone"
          className="relative min-h-0 flex-1 touch-none overflow-hidden select-none [-webkit-touch-callout:none]"
          onPointerDown={place}
          onPointerMove={follow}
          onPointerUp={lift}
          onPointerCancel={lift}
          onContextMenu={(e) => e.preventDefault()}
        >
          <p
            role="status"
            className="pointer-events-none absolute inset-x-6 top-6 text-center font-heading text-xl font-bold text-balance"
          >
            {message}
          </p>
          {tokens.map((t) => (
            <span
              key={t.key}
              aria-hidden
              style={{ left: t.x, top: t.y }}
              className={cn(
                "pointer-events-none absolute size-24 -translate-x-1/2 -translate-y-1/2 rounded-full transition-[opacity,scale] duration-300",
                COLORS[t.color],
                winner == null &&
                  tokens.length >= 2 &&
                  "motion-safe:animate-pulse",
                winner === t.key && "z-10 scale-150 ring-8 ring-foreground/20",
                winner != null && winner !== t.key && "opacity-15",
              )}
            />
          ))}
        </div>
      )}

      {drawn || winner != null || names.length >= 2 ? (
        <div className="flex border-t px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {drawn || winner != null ? (
            <Button
              type="button"
              variant="outline"
              className="mx-auto w-full max-w-sm"
              onClick={drawn ? drawName : restart}
            >
              <RefreshCw />
              Relancer
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              className="mx-auto w-full max-w-sm"
              onClick={drawName}
            >
              <Dices />
              Tirer parmi les prénoms
            </Button>
          )}
        </div>
      ) : null}
    </>
  );
}

export function WhoStarts({
  names = [],
  variant = "outline",
  size,
  className,
}: {
  /** Les prénoms déjà saisis, pour le tirage sans les doigts. */
  names?: string[];
  variant?: "outline" | "ghost";
  size?: "sm";
  className?: string;
}) {
  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button
            type="button"
            variant={variant}
            size={size}
            className={className}
          />
        }
      >
        <Dices />
        Qui commence ?
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="top-0 left-0 flex h-dvh max-w-none translate-x-0 translate-y-0 flex-col gap-0 rounded-none bg-background p-0 ring-0 sm:max-w-none"
      >
        {/* Dans le panneau, l'état repart de zéro à chaque ouverture. */}
        <WhoStartsPanel names={names} />
      </DialogContent>
    </Dialog>
  );
}
