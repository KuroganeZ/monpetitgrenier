// La séance de tri : les jeux pas encore notés, un par un, à noter d'un
// toucher. La note part tout de suite (setRatingAction) et le jeu suivant
// arrive ; « Passer » laisse un jeu pour plus tard.
//
// Pensée pour un moment creux, au téléphone : une boîte, son nom, ses
// faits, dix valeurs sur deux lignes. La carte se glisse du doigt (Motion) :
// lancée à gauche, le jeu est passé ; une fois noté, elle part à droite.
// Le bouton « Passer » fait la même chose, sans geste.

"use client";

import { useState, useTransition } from "react";
import {
  AnimatePresence,
  useMotionValue,
  useTransform,
  type PanInfo,
  type Variants,
  useIsPresent,
  useReducedMotion,
} from "motion/react";
import * as m from "motion/react-m";
import { INSTANT, PILL_SPRING, SNAP_SPRING } from "@/components/motion/springs";
import { useSwipeRelease } from "@/components/motion/use-swipe-release";
import { MOTION_SECONDS } from "@/components/motion/timing";
import Link from "next/link";
import { Check, SkipForward } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { ScoreRating } from "@/components/game/score-rating";

export type SessionGame = {
  id: string;
  name: string;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  /** « 2 à 4 joueurs · 1 h à 1 h 30 ». */
  facts: string;
  /** « Joué 3 fois », « Joué avant le journal », « Jamais sorti ». */
  history: string;
};

type Props = {
  games: SessionGame[];
  rate: (gameId: string, rating: number | null) => Promise<{ ok: true } | { ok: false; error: string }>;
};

export function RatingSession({ games, rate }: Props) {
  const [index, setIndex] = useState(0);
  const [rated, setRated] = useState(0);
  const [value, setValue] = useState<number | null>(null);
  const [pending, startTransition] = useTransition();
  // Le sens dans lequel la carte s'en va : passée (gauche) ou notée (droite).
  const [leaving, setLeaving] = useState<"left" | "right">("left");
  const game = games[index];

  function next(direction: "left" | "right" = "left") {
    setLeaving(direction);
    setValue(null);
    setIndex((i) => i + 1);
  }

  function choose(rating: number | null) {
    if (!game || pending || rating == null) return;
    setValue(rating);
    startTransition(async () => {
      const result = await rate(game.id, rating);
      if (!result.ok) {
        setValue(null);
        toast.error(result.error);
        return;
      }
      setRated((n) => n + 1);
      // Un temps pour voir sa note enregistrée, puis le jeu suivant.
      await new Promise((r) => setTimeout(r, 350));
      next("right");
    });
  }

  if (!game) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-2xl bg-card p-6 text-center shadow-paper">
        <span className="flex size-14 items-center justify-center rounded-full bg-mustard-300 text-ink">
          <Check className="size-7" aria-hidden />
        </span>
        <p className="font-heading text-2xl font-extrabold">
          {rated > 0 ? `${rated} jeu${rated > 1 ? "x" : ""} noté${rated > 1 ? "s" : ""}` : "Plus rien à noter"}
        </p>
        <p className="text-sm text-muted-foreground">
          Tes notes rangent la ludothèque, choisissent le jeu mis en avant et
          aident « Ce soir ? » à te proposer les bons jeux.
        </p>
        <Link href="/?sort=note" className={buttonVariants()}>
          Voir mes jeux par note
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="space-y-1.5">
        <div className="flex justify-between text-xs font-semibold text-muted-foreground tabular-nums">
          <span>
            {rated} noté{rated > 1 ? "s" : ""}
          </span>
          <span>{games.length - index} restant{games.length - index > 1 ? "s" : ""}</span>
        </div>
        <div
          className="h-2 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={games.length}
          aria-valuenow={index}
          aria-label="Avancement de la séance"
        >
          <div className="h-full bg-primary transition-[width]" style={{ width: `${(index / games.length) * 100}%` }} />
        </div>
      </div>

      <AnimatePresence mode="popLayout" initial={false} custom={leaving}>
        <SwipeableCard key={game.id} leaving={leaving} disabled={pending} onSkip={() => next("left")}>
        <div className="relative aspect-square w-56 max-w-full overflow-hidden rounded-xl bg-paper-tint">
          {game.imageUrl ?? game.thumbnailUrl ? (
            <GameImage imageUrl={game.imageUrl} thumbnailUrl={game.thumbnailUrl} sizes="224px" fit="contain" />
          ) : (
            <GamePlaceholder name={game.name} className="size-full" />
          )}
        </div>
        <div className="space-y-1">
          <h2 className="font-heading text-3xl leading-none font-black [font-stretch:62.5%]">{game.name}</h2>
          <p className="text-sm text-paper-muted">{game.facts}</p>
          <p className="text-sm font-semibold text-paper-accent">{game.history}</p>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-bold tracking-wider text-paper-muted uppercase">Ta note</p>
          <ScoreRating value={value} onChange={choose} size="lg" paper disabled={pending} />
        </div>
        </SwipeableCard>
      </AnimatePresence>
      <p className="text-center text-xs text-muted-foreground">Glisse la carte à gauche pour passer.</p>

      <Button type="button" variant="outline" size="lg" onClick={() => next("left")} disabled={pending}>
        <SkipForward />
        Passer, je le noterai plus tard
      </Button>
    </div>
  );
}

const CARD_VARIANTS: Variants = {
  enter: { opacity: 0, y: 24, scale: 0.96 },
  shown: { opacity: 1, y: 0, scale: 1 },
  leave: (direction: "left" | "right") => ({
    x: direction === "left" ? -420 : 420,
    rotate: direction === "left" ? -18 : 18,
    opacity: 0,
    transition: { duration: MOTION_SECONDS.panel, ease: [0.4, 0, 1, 1] },
  }),
};

/** Au-delà, une carte lâchée part : de la distance, ou de l'élan. */
const SWIPE_DISTANCE = 110;
const SWIPE_VELOCITY = 500;

/**
 * La carte d'un jeu : elle suit le doigt à l'horizontale, penche avec lui,
 * revient en place si on la lâche trop tôt, et part du côté du geste.
 */
function SwipeableCard({
  children,
  leaving,
  disabled,
  onSkip,
}: {
  children: React.ReactNode;
  leaving: "left" | "right";
  disabled: boolean;
  onSkip: () => void;
}) {
  const reduce = useReducedMotion();
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-240, 0, 240], [-14, 0, 14]);
  // La carte qui s'en va n'est plus là que pour l'œil.
  const present = useIsPresent();
  const { onPointerDownCapture, canCommitSwipe } = useSwipeRelease();
  const onDragEnd = (event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (!canCommitSwipe(event)) return;
    if (info.offset.x < -SWIPE_DISTANCE || info.velocity.x < -SWIPE_VELOCITY) onSkip();
  };
  return (
    <m.article
      custom={leaving}
      aria-hidden={present ? undefined : true}
      inert={!present}
      drag={disabled ? false : "x"}
      dragSnapToOrigin
      dragElastic={0.6}
      dragTransition={reduce ? { stiffness: 1000, damping: 90, bounceStiffness: 1000, bounceDamping: 90 } : SNAP_SPRING}
      onPointerDownCapture={onPointerDownCapture}
      onDragEnd={onDragEnd}
      style={{ x, rotate }}
      // Le sens de sortie vient d'AnimatePresence (custom) : celui du
      // dernier geste, connu seulement quand la carte s'en va.
      variants={CARD_VARIANTS}
      initial={reduce ? false : "enter"}
      animate="shown"
      exit={reduce ? { opacity: 0, transition: INSTANT } : "leave"}
      transition={reduce ? INSTANT : PILL_SPRING}
      className="[touch-action:pan-y_pinch-zoom]! flex cursor-grab flex-col items-center gap-4 rounded-2xl border border-paper-edge bg-paper p-4 text-center text-paper-foreground shadow-[0_4px_0_var(--paper-shadow)] active:cursor-grabbing"
    >
      {children}
    </m.article>
  );
}
