// « Tirer pour rafraîchir », à la Griotte, sur la page d'une soirée.
//
// L'app a coupé celui du navigateur (globals.css, « Au doigt ») : il
// faisait glisser toute la fenêtre. Celui-ci ne marche qu'en haut de la
// page et au doigt : on tire, la page descend avec résistance et Griotte
// descend au bout de sa corde ; passé le seuil, on relâche, elle se
// balance pendant que le serveur renvoie la soirée à jour
// (router.refresh), puis tout remonte.
//
// Client Component qui enveloppe le contenu de la page (rendu serveur).

"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Mascot } from "@/components/shared/mascot";
import { MASCOT_NAME } from "@/lib/mascot";
import { cn } from "@/lib/utils";

/** Distance à tirer (après résistance) pour actualiser, en pixels. */
const THRESHOLD = 90;
const MAX = 150;
/** Hauteur de la corde pendant la mise à jour. */
const HOLD = 80;
/** Durée minimale de la mise à jour, pour voir Griotte se balancer. */
const MIN_LOADING_MS = 700;

export function PullToRefresh({ className, children }: { className?: string; children: React.ReactNode }) {
  const router = useRouter();
  const [pull, setPull] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [isPending, startTransition] = useTransition();
  const start = useRef<{ y: number; x: number; active: boolean } | null>(null);
  const pullRef = useRef(0);

  const loading = waiting || isPending;

  useEffect(() => {
    const onStart = (e: TouchEvent) => {
      if (window.scrollY > 0 || e.touches.length !== 1 || loading) return;
      // Pas depuis un champ ou une fenêtre ouverte par-dessus.
      if ((e.target as Element | null)?.closest?.("input, textarea, select, [role=dialog]")) return;
      start.current = { y: e.touches[0]!.clientY, x: e.touches[0]!.clientX, active: false };
    };
    const onMove = (e: TouchEvent) => {
      const s = start.current;
      if (!s) return;
      const dy = e.touches[0]!.clientY - s.y;
      const dx = e.touches[0]!.clientX - s.x;
      if (!s.active) {
        // Un geste vers le bas, plus vertical qu'horizontal, et la page
        // toujours tout en haut : c'est un tirage.
        if (dy > 8 && Math.abs(dy) > Math.abs(dx) && window.scrollY <= 0) {
          s.active = true;
          setDragging(true);
        } else if (dy < -4 || Math.abs(dx) > 12) {
          start.current = null;
          return;
        } else return;
      }
      // Résistance : plus on tire, moins la page descend.
      const next = Math.min(MAX, Math.max(0, dy) * 0.5);
      pullRef.current = next;
      setPull(next);
    };
    const onEnd = () => {
      const s = start.current;
      start.current = null;
      if (!s?.active) return;
      setDragging(false);
      if (pullRef.current >= THRESHOLD) {
        setPull(HOLD);
        setWaiting(true);
        startTransition(() => router.refresh());
        setTimeout(() => setWaiting(false), MIN_LOADING_MS);
      } else setPull(0);
      pullRef.current = 0;
    };
    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchmove", onMove, { passive: true });
    document.addEventListener("touchend", onEnd);
    document.addEventListener("touchcancel", onEnd);
    return () => {
      document.removeEventListener("touchstart", onStart);
      document.removeEventListener("touchmove", onMove);
      document.removeEventListener("touchend", onEnd);
      document.removeEventListener("touchcancel", onEnd);
    };
  }, [loading, router]);

  // La mise à jour est finie : tout remonte.
  const shown = loading ? HOLD : pull;
  const ready = !loading && pull >= THRESHOLD;

  return (
    <>
      <div
        aria-hidden
        className={cn(
          "pointer-events-none fixed inset-x-0 top-0 z-40 flex flex-col items-center",
          !dragging && "transition-[height,opacity] duration-500 ease-spring motion-reduce:transition-none",
        )}
        style={{ height: shown, opacity: shown > 4 ? 1 : 0 }}
      >
        <span className={cn("flex flex-1 flex-col items-center", loading && "mpg-swing")}>
          <span className="w-[3px] flex-1 bg-[repeating-linear-gradient(#8a6a3c_0_6px,#a8844f_6px_12px)]" />
          <span className="-mt-1 inline-flex" style={{ transform: `rotate(${Math.min(12, pull / 10) - 6}deg)` }}>
            <Mascot mood={loading ? "loupe" : ready ? "joie" : "surprise"} size={56} />
          </span>
        </span>
      </div>
      <p className="sr-only" role="status">
        {loading ? `${MASCOT_NAME} met la soirée à jour…` : ""}
      </p>
      <div
        className={cn(
          className,
          !dragging && "transition-transform duration-500 ease-spring motion-reduce:transition-none",
        )}
        style={shown > 0 ? { transform: `translateY(${shown}px)` } : undefined}
      >
        {children}
      </div>
    </>
  );
}
