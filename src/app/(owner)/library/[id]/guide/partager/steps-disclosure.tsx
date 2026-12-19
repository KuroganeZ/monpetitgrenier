// Les étapes du lien invité, côté hôte : repliées sur téléphone (le lien à
// partager passe d'abord), ouvertes d'office à l'ordinateur, où la
// préparation est la tâche principale. Le résumé reste toujours là pour
// replier ou déplier.
//
// Pas de CSS ::details-content pour ça : Safari le reconnaît mais ne montre
// pas le contenu replié. Au rendu serveur, c'est replié ; l'ouverture large
// arrive au chargement.

"use client";

import { useSyncExternalStore, type ReactNode } from "react";

const WIDE = "(min-width: 64rem)";

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(WIDE);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

export function StepsDisclosure({
  summary,
  forceOpen,
  className,
  children,
}: {
  summary: ReactNode;
  /** Une erreur à montrer : ouvert partout. */
  forceOpen: boolean;
  className?: string;
  children: ReactNode;
}) {
  const wide = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(WIDE).matches,
    () => false,
  );
  return (
    <details open={forceOpen || wide} className={className}>
      {summary}
      {children}
    </details>
  );
}
