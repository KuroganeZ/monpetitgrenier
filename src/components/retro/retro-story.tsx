// La rétrospective en mode « histoire » : une carte à la fois, en plein
// écran, avec les barres en haut qui disent où l'on en est. Les cartes
// défilent seules ; un toucher à droite avance, à gauche revient, et un
// appui long met en pause. Chaque carte s'anime en arrivant (globals.css,
// « Rétro en mode histoire ») et ses chiffres défilent (CountUp).
//
// Client Component : les cartes elles-mêmes (RetroCardView) sont rendues
// par le serveur et passées telles quelles. Si l'appareil demande moins
// d'animations, rien ne défile seul : on avance au toucher.

"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { RetroShareButton } from "./retro-share-button";

/** Temps passé sur chaque carte avant de passer à la suivante. */
const CARD_MS = 6500;
/** Au-delà, un appui est une pause et non un toucher. */
const HOLD_MS = 300;

export type StoryCard = { id: string; summary: string; node: React.ReactNode };

export function RetroStory({ year, cards }: { year: number; cards: StoryCard[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const pressedAt = useRef(0);
  const last = cards.length - 1;
  const card = cards[index]!;

  const go = (i: number) => setIndex(Math.max(0, Math.min(last, i)));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") setIndex((i) => Math.min(last, i + 1));
      if (e.key === "ArrowLeft") setIndex((i) => Math.max(0, i - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [last]);

  // Un appui long met en pause ; en le relâchant, on ne change pas de
  // carte. Un toucher (ou le clavier) change de carte.
  const held = useRef(false);
  const press = () => {
    pressedAt.current = Date.now();
    setPaused(true);
  };
  const release = () => {
    if (pressedAt.current) held.current = Date.now() - pressedAt.current > HOLD_MS;
    pressedAt.current = 0;
    setPaused(false);
  };
  const tap = (delta: number) => {
    if (held.current) {
      held.current = false;
      return;
    }
    go(index + delta);
  };

  return (
    <section
      aria-roledescription="histoire"
      aria-label={`Rétro ${year}, carte ${index + 1} sur ${cards.length}`}
      className="flex h-dvh flex-col items-center gap-3 px-4 pt-[calc(3.75rem+env(safe-area-inset-top))] pb-[calc(1rem+env(safe-area-inset-bottom))]"
    >
      {/* Les barres d'histoire : passées pleines, en cours qui se remplit. */}
      <div className="flex w-[min(100%,28rem,calc((100dvh-10.5rem)*0.5625))] gap-1" aria-hidden>
        {cards.map((c, i) => (
          <span key={c.id} className="h-1 flex-1 overflow-hidden rounded-full bg-foreground/20">
            {i < index ? <span className="block h-full w-full bg-foreground/80" /> : null}
            {i === index ? (
              <span
                key={index}
                className="mpg-story-fill block h-full bg-foreground/80"
                style={{ animationDuration: `${CARD_MS}ms`, animationPlayState: paused ? "paused" : "running" }}
                onAnimationEnd={() => {
                  if (index < last) setIndex(index + 1);
                }}
              />
            ) : null}
          </span>
        ))}
      </div>

      <div className="relative w-[min(100%,28rem,calc((100dvh-10.5rem)*0.5625))]">
        <div key={card.id} className="mpg-story-card">
          {card.node}
        </div>
        {/* Les zones de toucher : à gauche on revient, à droite on avance. */}
        <button
          type="button"
          aria-label="Carte précédente"
          disabled={index === 0}
          onPointerDown={press}
          onPointerUp={release}
          onPointerCancel={release}
          onPointerLeave={release}
          onClick={() => tap(-1)}
          className="absolute inset-y-0 left-0 w-[35%] cursor-w-resize disabled:cursor-default"
        />
        <button
          type="button"
          aria-label="Carte suivante"
          disabled={index === last}
          onPointerDown={press}
          onPointerUp={release}
          onPointerCancel={release}
          onPointerLeave={release}
          onClick={() => tap(1)}
          className="absolute inset-y-0 right-0 w-[65%] cursor-e-resize disabled:cursor-default"
        />
      </div>

      <div className={cn("flex items-center gap-2")}>
        <RetroShareButton
          url={`/retro/${year}/carte/${card.id}`}
          fileName={`retro-${year}-${card.id}.png`}
          text={card.summary}
        />
      </div>
    </section>
  );
}
