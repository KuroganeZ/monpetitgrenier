"use client";

// <details> natif qu'on peut refermer comme un menu : Échap (le focus
// revient sur le <summary>), un clic ou un focus en dehors.
//
// Sert aux menus « ⋯ » de la fiche jeu et du billet de soirée. Le
// <details> garde l'essentiel sans JavaScript : il s'ouvre et se ferme
// au clic ou au clavier, sans état React. On ne fait que poser
// `open = false` sur l'élément du DOM : React ne gère pas cet attribut,
// donc aucun souci d'hydratation.
//
// Ces menus ouvrent des boîtes de dialogue (supprimer, refaire…). Tant
// qu'une boîte est ouverte, on ne referme rien : son Échap et ses clics
// lui appartiennent, et elle rend le focus à son bouton, qui doit
// rester visible dans le menu.

import { useEffect, useLayoutEffect, useRef } from "react";

// Les modales natives et Base UI doivent pouvoir fermer seules. Une modale
// Base UI peut rester montée pendant son animation de sortie.
const OPEN_DIALOG = 'dialog[open], [role="dialog"]:not([data-closed]):not([hidden]), [role="alertdialog"]:not([data-closed]):not([hidden])';

export function DismissibleDetails({
  className,
  children,
  closeToken,
}: {
  className?: string;
  children: React.ReactNode;
  /** Une mutation réussie peut rendre les actions ouvertes obsolètes. */
  closeToken?: string;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const previousToken = useRef(closeToken);

  useLayoutEffect(() => {
    const changed = previousToken.current !== closeToken;
    previousToken.current = closeToken;
    const details = ref.current;
    if (!changed || !details?.open) return;
    details.open = false;
    details.querySelector("summary")?.focus({ preventScroll: true });
  }, [closeToken]);

  useEffect(() => {
    const details = ref.current;
    if (!details) return;

    function isOutside(target: EventTarget | null) {
      return target instanceof Node && !details!.contains(target);
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.key !== "Escape" || !details!.open) return;
      if (document.querySelector(OPEN_DIALOG)) return;
      if (!details!.contains(document.activeElement)) return;
      details!.open = false;
      details!.querySelector("summary")?.focus();
    }

    function onPointerDownOrFocusIn(event: Event) {
      if (!details!.open || !isOutside(event.target)) return;
      if (document.querySelector(OPEN_DIALOG)) return;
      details!.open = false;
    }

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDownOrFocusIn);
    document.addEventListener("focusin", onPointerDownOrFocusIn);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDownOrFocusIn);
      document.removeEventListener("focusin", onPointerDownOrFocusIn);
    };
  }, []);

  return (
    <details ref={ref} className={className}>
      {children}
    </details>
  );
}
