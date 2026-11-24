// Note quelle boîte de la ludothèque vient d'être touchée, et son image,
// pour la faire voler jusqu'à la fiche (cf. cover-flight.tsx). Un seul
// écouteur pour toute l'app, posé par le layout racine : les cartes
// (GameCover) restent des Server Components sans JavaScript.

"use client";

import { useEffect } from "react";
import { rememberCoverFlight } from "./cover-flight-client";

export function CoverFlightTracker() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const link = (e.target as Element | null)?.closest?.("a[data-cover-id]");
      if (!(link instanceof HTMLAnchorElement)) return;
      const img = link.querySelector("img");
      rememberCoverFlight(link.dataset.coverId ?? "", img?.currentSrc || null);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  return null;
}
