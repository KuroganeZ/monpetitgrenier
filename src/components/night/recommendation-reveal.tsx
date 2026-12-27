// Le jeu de la soirée, dévoilé comme une carte : face cachée d'abord, un
// roulement de tambour de Griotte, puis la carte se retourne sur le jeu
// recommandé, avec des confettis.
//
// Client Component : il enveloppe la carte de recommandation (rendue par
// le serveur). Le dévoilement n'a lieu qu'une fois par soirée et par jeu :
// le navigateur se souvient des cartes déjà retournées. Si la
// recommandation change (nouveaux votes, nouvelles réponses), la nouvelle
// se dévoile à son tour.

"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Mascot } from "@/components/shared/mascot";
import { Burst } from "@/components/shared/burst";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MOTION_MS } from "@/components/motion/timing";

const STORAGE_KEY = "mpg-revealed";
const EVENT = "mpg-revealed";
/** Au-delà, on oublie les plus anciennes. */
const MAX_KEPT = 50;

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EVENT, onChange);
  };
}

function readRaw(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? "[]";
  } catch {
    return "[]";
  }
}

function parse(raw: string): string[] {
  try {
    const list: unknown = JSON.parse(raw);
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function remember(key: string) {
  const list = parse(readRaw()).filter((k) => k !== key);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...list, key].slice(-MAX_KEPT)));
  } catch {
    // Stockage indisponible (navigation privée) : on redévoilera, tant pis.
  }
  window.dispatchEvent(new Event(EVENT));
}

type Phase = "hidden" | "drum" | "shown";

export function RecommendationReveal({
  revealKey,
  children,
}: {
  /** Identifie la carte : la soirée et le jeu recommandé. */
  revealKey: string;
  children: React.ReactNode;
}) {
  // Côté serveur, rien n'est encore dévoilé : la carte part face cachée.
  const raw = useSyncExternalStore(subscribe, readRaw, () => "[]");
  const seen = parse(raw).includes(revealKey);
  const [phase, setPhase] = useState<Phase>("hidden");
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  // Déjà vue avant cette visite : la carte, simplement.
  if (seen && revealedKey !== revealKey) return <>{children}</>;

  const current: Phase = revealedKey === revealKey ? "shown" : phase === "drum" ? "drum" : "hidden";

  const reveal = () => {
    const quiet = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const done = () => {
      setRevealedKey(revealKey);
      setPhase("shown");
      remember(revealKey);
    };
    if (quiet) {
      done();
      return;
    }
    setPhase("drum");
    timer.current = setTimeout(done, MOTION_MS.confirm);
  };

  const shown = current === "shown";
  return (
    <div className="chemin-flip-scene relative">
      {shown ? <Burst big pieces={18} spread={140} top="40%" /> : null}
      <div data-flipped={shown} className="chemin-flip grid">
        <div
          inert={shown}
          className={cn(
            "chemin-face col-start-1 row-start-1 flex flex-col items-center justify-center gap-3 rounded-xl border-4 border-paper p-5 text-center text-white shadow-box",
            "bg-[repeating-linear-gradient(45deg,var(--color-vermillon-600)_0_14px,var(--color-vermillon-700)_14px_28px)]",
            current === "drum" && "mpg-shake",
          )}
        >
          <p className="font-heading text-sm font-extrabold tracking-wide text-mustard-200 uppercase">
            {current === "drum" ? "Roulement de tambour…" : "Le jeu de la soirée"}
          </p>
          <span className={cn("inline-flex", current === "drum" && "mpg-drum")}>
            <Mascot mood="surprise" size={84} plate />
          </span>
          <Button
            type="button"
            onClick={reveal}
            disabled={current === "drum"}
            className="bg-mustard-300 text-ink [--btn-edge:var(--color-mustard-600)] hover:bg-mustard-200"
          >
            Dévoiler le jeu de la soirée
          </Button>
        </div>
        <div inert={!shown} className="chemin-face chemin-face-back col-start-1 row-start-1">
          {children}
        </div>
      </div>
    </div>
  );
}
