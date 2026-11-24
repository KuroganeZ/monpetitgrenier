// Côté navigateur de CoverFlight : la boîte qui vient d'être touchée.
// Gardée quelques secondes dans sessionStorage, le temps du changement
// de page.

"use client";

import { useState, useSyncExternalStore } from "react";

const KEY = "mpg-cover-flight";
/** Au-delà, le clic est trop ancien : ce n'est plus ce vol-là. */
const FRESH_MS = 6000;

type Flight = { id: string; src: string | null; at: number };

function read(): Flight | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const flight = JSON.parse(raw) as Flight;
    return Date.now() - flight.at < FRESH_MS ? flight : null;
  } catch {
    return null;
  }
}

/** À appeler au toucher d'une boîte de la ludothèque. */
export function rememberCoverFlight(id: string, src: string | null) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ id, src, at: Date.now() }));
  } catch {
    // Stockage indisponible : la page change sans voler.
  }
}

export function forgetCoverFlight() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // rien à oublier
  }
}

const noSubscribe = () => () => {};

/**
 * L'image de la boîte qui vole vers ce jeu, ou null. Lue une fois au
 * rendu : sur le serveur (et à l'hydratation), aucun vol.
 */
export function useCoverFlightSrc(gameId: string): string | null {
  return useSyncExternalStore(
    noSubscribe,
    () => {
      const flight = read();
      return flight && flight.id === gameId ? (flight.src ?? "") : null;
    },
    () => null,
  );
}

/**
 * Vrai si l'on arrive sur ce jeu en vol depuis la ludothèque. Figé au
 * premier rendu : la réponse ne doit pas changer une fois le vol oublié.
 */
export function useArrivedByFlight(gameId: string): boolean {
  const [arrived] = useState(() => typeof window !== "undefined" && read()?.id === gameId);
  return arrived;
}
