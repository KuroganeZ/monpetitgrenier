"use client";

import { useRef, type PointerEvent as ReactPointerEvent } from "react";

/** Motion appelle onDragEnd sur pointercancel également, avec le dernier
 * déplacement : ne jamais transformer un scroll/pincement en action métier.
 * La deuxième pression, même avant pointercancel, annule cette tentative.
 * Utiliser [touch-action:pan-y_pinch-zoom]! sur la cible : Motion réécrit
 * lui-même l'attribut style en pan-y dès que drag="x" est actif. */
export function useSwipeRelease() {
  const pointer = useRef<number | null>(null);

  function onPointerDownCapture(event: ReactPointerEvent) {
    pointer.current = event.isPrimary && event.button === 0 ? event.pointerId : null;
  }

  function canCommitSwipe(event: MouseEvent | TouchEvent | PointerEvent) {
    if (!("pointerId" in event) || pointer.current !== event.pointerId) return false;
    pointer.current = null;
    return event.type === "pointerup";
  }

  return { onPointerDownCapture, canCommitSwipe };
}
