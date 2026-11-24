// Empêche le zoom par pincement sur iOS.
//
// Ailleurs, `touch-action: pan-x pan-y` (globals.css) suffit. Safari iOS
// ne l'applique pas au pincement : il n'y a que ses événements de geste,
// propres à WebKit, pour l'en empêcher. Hors iOS, ce composant ne fait rien.
//
// Client Component sans rendu : il pose l'écouteur une fois, au montage
// du layout racine.

"use client";

import { useEffect } from "react";

export function NoPinchZoom() {
  useEffect(() => {
    const stop = (e: Event) => e.preventDefault();
    document.addEventListener("gesturestart", stop);
    document.addEventListener("gesturechange", stop);
    return () => {
      document.removeEventListener("gesturestart", stop);
      document.removeEventListener("gesturechange", stop);
    };
  }, []);
  return null;
}
