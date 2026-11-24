// Empêche le zoom par pincement sur iOS.
//
// Safari iOS ignore `user-scalable=no` et `maximum-scale` du viewport
// (choix d'accessibilité d'Apple) ; il n'y a que ses événements de geste,
// propres à WebKit, pour l'en empêcher. Ailleurs, le viewport et
// `touch-action` (globals.css) suffisent, et ce composant ne fait rien.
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
