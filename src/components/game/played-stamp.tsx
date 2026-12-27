// Le tampon « Joué ! » qui tombe sur la boîte quand on vient d'enregistrer
// une partie de ce jeu, et Griotte qui fête les paliers (1re, 10e, 25e…).
//
// Client Component posé sur la boîte de la fiche. Il attend l'événement
// « mpg-played » envoyé par LogPlayButton, puis le nombre de parties à
// jour (rafraîchi par le serveur) pour savoir si c'est un palier.

"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Mascot } from "@/components/shared/mascot";

export const PLAYED_EVENT = "mpg-played";

/** Prévenir la fiche qu'une partie de ce jeu vient d'être enregistrée. */
export function announcePlayed(gameId: string) {
  window.dispatchEvent(new CustomEvent(PLAYED_EVENT, { detail: { gameId } }));
}

const MILESTONES: Record<number, string> = {
  1: "Première partie ! Enfin sorti de sa boîte.",
  5: "5 parties : il prend ses habitudes à la maison.",
  10: "10e partie ! Il devient un classique du grenier.",
  25: "25 parties : un pilier de la ludothèque.",
  50: "50 parties ! Celui-là, tu ne t'en lasses pas.",
  100: "100 parties. Respect.",
};

function stampDate(): string {
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" })
    .format(new Date())
    .toUpperCase();
}

export function PlayedStamp({ gameId, gameName, totalPlayed }: { gameId: string; gameName: string; totalPlayed: number }) {
  const [stamp, setStamp] = useState<{ beat: number; date: string }>({ beat: 0, date: "" });
  // Le compte au moment du tampon : le palier se lit quand il augmente.
  const before = useRef<number | null>(null);

  useEffect(() => {
    const onPlayed = (e: Event) => {
      if ((e as CustomEvent<{ gameId: string }>).detail?.gameId !== gameId) return;
      before.current = totalPlayed;
      setStamp((s) => ({ beat: s.beat + 1, date: stampDate() }));
    };
    window.addEventListener(PLAYED_EVENT, onPlayed);
    return () => window.removeEventListener(PLAYED_EVENT, onPlayed);
  }, [gameId, totalPlayed]);

  useEffect(() => {
    if (before.current === null || totalPlayed <= before.current) return;
    before.current = null;
    const text = MILESTONES[totalPlayed];
    if (!text) return;
    toast.custom(
      () => (
        <div className="flex w-[min(22rem,calc(100vw-2rem))] items-center gap-3 rounded-2xl bg-ink py-2 pr-4 pl-2 text-ink-foreground shadow-lg">
          <Mascot state="reussir" size={64} plate animate />
          <p className="text-sm leading-snug">
            <strong className="text-mustard-300">{gameName}</strong>
            <br />
            {text}
          </p>
        </div>
      ),
      { duration: 4000 },
    );
  }, [totalPlayed, gameName]);

  if (stamp.beat === 0) return null;
  return (
    <span key={stamp.beat} aria-hidden className="pointer-events-none absolute inset-0 z-10">
      <span className="mpg-splat absolute inset-0 rounded-xl" />
      <span className="mpg-stamp flex size-20 flex-col items-center justify-center rounded-full border-4 border-vermillon-600 bg-paper/90 text-vermillon-600 shadow-[inset_0_0_0_3px_var(--paper),inset_0_0_0_5px_var(--color-vermillon-600)] sm:size-28">
        <span className="font-heading text-2xl leading-[0.9] font-black uppercase [font-stretch:62.5%] sm:text-3xl">
          Joué&nbsp;!
        </span>
        <span className="text-[11px] font-extrabold tracking-wide">{stamp.date}</span>
      </span>
    </span>
  );
}
