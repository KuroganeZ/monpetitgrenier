// La séance de notation : une boîte à la fois, un choix explicite avant
// écriture. Le curseur natif garde les gestes, le clavier et les demi-points.
// La zone de balayage reste distincte des contrôles de note.
"use client";

import { useEffect, useRef, useState } from "react";
import { useMotionValue, useTransform, type PanInfo, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { SNAP_SPRING } from "@/components/motion/springs";
import { useSwipeRelease } from "@/components/motion/use-swipe-release";
import Link from "next/link";
import { Check, SkipForward, Undo2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { GameImage } from "@/components/game/game-image";
import { GamePlaceholder } from "@/components/game/game-placeholder";
import { formatRating, formatRatingValue, RATING_MIN, RATING_MAX, RATING_STEP } from "@/lib/rating";

export type SessionGame = {
  id: string;
  name: string;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  bggRating: number | null;
  facts: string;
  history: string;
};

type Props = {
  games: SessionGame[];
  alreadyRated: number;
  ownedCount: number;
  rate: (gameId: string, rating: number | null, expectedRating: number | null) => Promise<{ ok: true } | { ok: false; error: string }>;
};

type Choice = { game: SessionGame; note: number | null };
const INITIAL_VALUE = 7;

export function RatingSession({ games, alreadyRated, ownedCount, rate }: Props) {
  // La Server Action invalide la collection : une nouvelle prop pourrait
  // avoir retiré le jeu tout juste noté. La file initiale est le repère
  // stable de cette séance, et chaque choix n'avance qu'après confirmation.
  const [queue] = useState(() => games);
  const [initialCounts] = useState(() => ({ alreadyRated, ownedCount }));
  const [choices, setChoices] = useState<Choice[]>([]);
  const [value, setValue] = useState<number | null>(null);
  const [busy, setBusy] = useState<"save" | "undo" | null>(null);
  const busyRef = useRef(false);
  const [error, setError] = useState<{ kind: "save" | "undo"; message: string } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const previousIndex = useRef(0);
  const index = choices.length;
  const rated = choices.filter((choice) => choice.note !== null);
  const last = choices.at(-1);
  const game = queue[index];
  const remaining = queue.length - index;
  const sliderValue = value ?? INITIAL_VALUE;

  // Ne pas voler le focus à l'ouverture, mais l'amener au nouveau titre
  // après un choix, y compris au terme de la séance et lors du retour.
  useEffect(() => {
    if (previousIndex.current !== index) {
      previousIndex.current = index;
      heading.current?.focus();
    }
  }, [index]);

  function updateValue(note: number) {
    if (busyRef.current) return;
    setValue(Math.max(RATING_MIN, Math.min(RATING_MAX, note)));
    setError(null);
  }

  function advance(note: number | null) {
    if (!game) return;
    setChoices((history) => [...history, { game, note }]);
    setValue(null);
    setError(null);
  }

  function skip() {
    if (!busyRef.current) advance(null);
  }

  async function save() {
    if (!game || value === null || busyRef.current) return;
    busyRef.current = true;
    setBusy("save");
    setError(null);
    try {
      const result = await rate(game.id, value, null);
      if (!result.ok) setError({ kind: "save", message: result.error });
      else advance(value);
    } catch {
      setError({ kind: "save", message: "Impossible de confirmer la note. Réessaie." });
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  }

  async function undo() {
    if (!last || busyRef.current) return;
    busyRef.current = true;
    setBusy("undo");
    setError(null);
    try {
      // Tous les jeux de la file étaient non notés au départ. Un retour
      // sur un jeu validé doit donc annuler sa note en base, contrairement
      // au retour sur un jeu passé, sans écriture.
      if (last.note !== null) {
        const result = await rate(last.game.id, null, last.note);
        if (!result.ok) { setError({ kind: "undo", message: result.error }); return; }
      }
      setChoices((history) => history.slice(0, -1));
      setValue(last.note);
    } catch {
      setError({ kind: "undo", message: "Impossible de confirmer l’annulation. Réessaie." });
    } finally {
      busyRef.current = false;
      setBusy(null);
    }
  }

  return (
    <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,.85fr)]">
      {game ? (
        <section className="flex min-w-0 flex-col gap-5 rounded-2xl border bg-card p-3 sm:p-5" aria-label="Jeu à noter">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-muted-foreground tabular-nums">
              <span className="rounded-full border bg-muted px-2.5 py-1 text-foreground">Jeu {index + 1} / {queue.length}</span>
              <span><span>{rated.length} noté{rated.length > 1 ? "s" : ""}</span> · {remaining} restant{remaining > 1 ? "s" : ""}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={queue.length} aria-valuenow={index} aria-label="Avancement de la séance">
              <div className="h-full bg-primary motion-safe:transition-[width]" style={{ width: `${index / queue.length * 100}%` }} />
            </div>
          </div>
          <SwipeableCard key={game.id} disabled={busy !== null} onSkip={skip}>
            <div className="relative aspect-square w-[70px] shrink-0 overflow-hidden rounded-xl border bg-muted sm:w-28">
              {game.imageUrl ?? game.thumbnailUrl ? (
                <GameImage imageUrl={game.imageUrl} thumbnailUrl={game.thumbnailUrl} sizes="(min-width: 640px) 112px, 70px" fit="contain" />
              ) : <GamePlaceholder name={game.name} className="size-full" />}
            </div>
            <div className="min-w-0 space-y-1">
              <h2 ref={heading} tabIndex={-1} data-rating-game className="text-title wrap-anywhere text-2xl leading-tight outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-3xl">{game.name}</h2>
              {game.facts && <p className="text-sm text-muted-foreground">{game.facts}</p>}
              <p className="text-xs font-semibold text-muted-foreground sm:text-sm">{game.history} · non noté</p>
            </div>
          </SwipeableCard>
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/40 p-3 sm:p-4">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-muted-foreground">Ma note personnelle</p>
                <output aria-live="polite" data-rating-value className="block wrap-anywhere font-display text-4xl leading-none font-bold text-primary tabular-nums">{value === null ? "Non noté" : formatRating(value)}</output>
              </div>
              <span className="rounded-full border bg-card px-2 py-1 text-xs font-semibold text-foreground">Échelle 1–10</span>
            </div>
            <div className="space-y-1">
              <label htmlFor="session-rating" className="text-sm font-semibold text-muted-foreground">Ajuster la note par demi-point</label>
              <input id="session-rating" type="range" min={RATING_MIN} max={RATING_MAX} step={RATING_STEP} value={sliderValue}
                disabled={busy !== null}
                aria-valuetext={`${formatRatingValue(sliderValue)} sur 10${value === null ? " (pas encore choisie)" : ""}`}
                onChange={(event) => updateValue(Number(event.target.value))}
                onPointerUp={(event) => { if (event.isPrimary && value === null) updateValue(Number(event.currentTarget.value)); }}
                onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); updateValue(sliderValue); } }}
                className="block min-h-11 w-full cursor-pointer accent-primary focus-visible:rounded-md focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed" />
              <div aria-hidden className="flex justify-between text-xs font-semibold text-muted-foreground tabular-nums"><span>1</span><span>5,5</span><span>10</span></div>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <Button type="button" variant="outline" className="min-w-20" disabled={busy !== null || sliderValue <= RATING_MIN} onClick={() => updateValue(sliderValue - RATING_STEP)}>− 0,5</Button>
              <Button type="button" variant="outline" className="min-w-20" disabled={busy !== null || sliderValue >= RATING_MAX} onClick={() => updateValue(sliderValue + RATING_STEP)}>+ 0,5</Button>
            </div>
          </div>
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] gap-2">
            <Button type="button" variant="outline" size="lg" onClick={skip} disabled={busy !== null}><SkipForward aria-hidden /> Passer</Button>
            <Button type="button" size="lg" onClick={save} loading={busy === "save"} disabled={value === null || busy === "undo"}>Valider ma note</Button>
          </div>
          {error?.kind === "save" && <p role="alert" className="rounded-xl border border-destructive/50 bg-destructive/10 p-3 text-sm font-semibold text-destructive wrap-anywhere">{error.message}</p>}
          <p className="text-xs text-muted-foreground">Passer garde le jeu pour plus tard. Tu peux aussi glisser la boîte vers la gauche.</p>
        </section>
      ) : (
        <section className="flex min-w-0 flex-col items-center gap-4 rounded-2xl border bg-card p-6 text-center">
          <span className="flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary"><Check className="size-7" aria-hidden /></span>
          <h2 ref={heading} tabIndex={-1} className="font-display wrap-anywhere text-3xl font-bold outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {queue.length === 0 ? "Plus rien à noter" : "Séance terminée"}
          </h2>
          <p className="text-lg font-semibold">{rated.length} jeu{rated.length > 1 ? "x" : ""} noté{rated.length > 1 ? "s" : ""}</p>
          <p className="text-sm text-muted-foreground">{queue.length ? "Tes notes sont enregistrées, les jeux passés restent non notés." : "Toutes tes notes sont déjà renseignées."}</p>
          <Link href="/?sort=note" className={buttonVariants()}>Voir mes jeux par note</Link>
        </section>
      )}
      <aside className="min-w-0 space-y-4 rounded-2xl border bg-card p-3 sm:p-5" aria-labelledby="rating-session-summary">
        <div className="space-y-1">
          <h2 id="rating-session-summary" className="font-heading text-xl font-bold">Ta séance</h2>
          <p className="text-sm text-muted-foreground tabular-nums">{initialCounts.alreadyRated + rated.length} sur {initialCounts.ownedCount} jeux de base notés.</p>
          {game && <p className="text-sm text-muted-foreground">La note BGG est une indication collective, pas ta note personnelle.</p>}
        </div>
        {game && <div className="space-y-1 rounded-xl border bg-muted/40 p-3">
          <p className="text-xs font-semibold text-muted-foreground">Note BGG</p>
          <p className="font-display wrap-anywhere text-3xl font-bold text-foreground tabular-nums">{game.bggRating == null ? "Non renseignée" : `${formatRatingValue(game.bggRating)}/10`}</p>
          <p className="text-xs text-muted-foreground">Distincte de ma note personnelle</p>
        </div>}
        <div className="space-y-2">
          <h3 className="font-heading font-bold">Notes de la séance</h3>
          {rated.length ? (
            <ul className="divide-y" aria-label="Notes enregistrées pendant la séance">
              {[...rated].reverse().map(({ game, note }) => (
                <li key={game.id} className="flex min-w-0 items-baseline justify-between gap-3 py-2 text-sm"><span className="min-w-0 wrap-anywhere">{game.name}</span><strong className="shrink-0 text-primary tabular-nums">{formatRating(note!)}</strong></li>
              ))}
            </ul>
          ) : <p className="rounded-xl bg-muted/50 p-3 text-sm text-muted-foreground">Aucune note enregistrée dans cette séance.</p>}
          {choices.length > rated.length && <p className="text-xs text-muted-foreground">{choices.length - rated.length} passé{choices.length - rated.length > 1 ? "s" : ""} pour plus tard.</p>}
        </div>
        {last && <Button type="button" variant="outline" className="w-full" onClick={undo} loading={busy === "undo"} disabled={busy === "save"}><Undo2 aria-hidden /> Annuler le dernier choix</Button>}
        {error?.kind === "undo" && <p role="alert" className="rounded-xl border border-destructive/50 bg-destructive/10 p-3 text-sm font-semibold text-destructive wrap-anywhere">{error.message}</p>}
      </aside>
    </div>
  );
}

/** Le balayage se limite à l'en-tête du jeu, jamais au curseur natif.
 * pointercancel / second doigt ne valident pas de passage. */
function SwipeableCard({ children, disabled, onSkip }: { children: React.ReactNode; disabled: boolean; onSkip: () => void }) {
  const reduce = useReducedMotion();
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-240, 0, 240], [-7, 0, 7]);
  const { onPointerDownCapture, canCommitSwipe } = useSwipeRelease();
  function onDragEnd(event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) {
    if (canCommitSwipe(event) && (info.offset.x < -110 || info.velocity.x < -500)) onSkip();
  }
  return (
    <m.article drag={disabled ? false : "x"} dragSnapToOrigin dragElastic={0.45}
      dragTransition={reduce ? { stiffness: 1000, damping: 90, bounceStiffness: 1000, bounceDamping: 90 } : SNAP_SPRING}
      onPointerDownCapture={onPointerDownCapture} onDragEnd={onDragEnd}
      style={{ x, rotate: reduce ? 0 : rotate }}
      className="[touch-action:pan-y_pinch-zoom]! flex min-w-0 cursor-grab items-start gap-3 active:cursor-grabbing sm:items-center sm:gap-4">
      {children}
    </m.article>
  );
}
