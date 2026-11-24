// La jaquette qui vole de la ludothèque jusqu'à l'en-tête de la fiche.
//
// Les deux boîtes (la carte de la grille et l'en-tête de la fiche) portent
// le même nom de View Transition : au changement de page, le navigateur
// fait voler l'une jusqu'à l'autre (React <ViewTransition>, cf.
// node_modules/next/dist/docs/01-app/02-guides/view-transitions.md).
// Sans prise en charge du navigateur, la page change simplement.
//
// Pour que la boîte vole dès le premier toucher, sans attendre le
// serveur, on note au clic quelle boîte part et son image
// (rememberCoverFlight) : le squelette de la fiche (library/[id]/loading)
// l'affiche aussitôt à sa place d'arrivée. Et l'en-tête de la fiche ne
// rejoue pas sa propre arrivée (« la boîte se pose ») par-dessus le vol.

import { ViewTransition } from "react";

export function coverFlightName(gameId: string): string {
  return `cover-${gameId}`;
}

/** Enveloppe une boîte de jeu qui vole d'une page à l'autre. */
export function CoverFlight({ gameId, children }: { gameId: string; children: React.ReactNode }) {
  return (
    <ViewTransition name={coverFlightName(gameId)} share="cover-flight" default="none">
      {children}
    </ViewTransition>
  );
}
