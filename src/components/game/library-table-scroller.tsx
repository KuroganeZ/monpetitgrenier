// Le cadre du tableau de la ludothèque, avec un en-tête qui reste visible.
//
// Le tableau défile de côté dans son cadre (overflow-x) quand ses colonnes
// dépassent l'écran. Or un cadre qui défile retient tout `position:
// sticky` : le <thead> ne peut pas coller en haut de la PAGE. Au bout de
// quelques lignes, on ne savait plus ce que voulaient dire « 2–4 » ou « — ».
//
// D'où une copie de l'en-tête (`header`), collée juste sous la barre de
// recherche, qui n'apparaît qu'une fois le vrai en-tête sorti de l'écran,
// et qui suit le défilement de côté du tableau. Elle est cachée aux
// lecteurs d'écran (le vrai <thead> reste là pour eux) et ses liens de tri
// sont hors de la tabulation, mais ils marchent au toucher.

"use client";

import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** La barre de recherche collée en haut de la ludothèque. */
export const LIBRARY_TOOLBAR_ATTR = "data-library-toolbar";

export function LibraryTableScroller({
  header,
  children,
}: {
  /** Le même en-tête que le tableau, dans sa propre <table>. */
  header: ReactNode;
  children: ReactNode;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  const [top, setTop] = useState(0);

  // Hauteur de la barre de recherche : elle grandit quand des filtres
  // actifs s'y affichent, l'en-tête se pose toujours juste dessous.
  useEffect(() => {
    const toolbar = document.querySelector(`[${LIBRARY_TOOLBAR_ATTR}]`);
    if (!(toolbar instanceof HTMLElement)) return;
    const observer = new ResizeObserver(() => setTop(toolbar.offsetHeight));
    observer.observe(toolbar);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const scroller = scrollRef.current;
    const ghost = ghostRef.current;
    const anchor = anchorRef.current;
    if (!scroller || !ghost || !anchor) return;
    const thead = scroller.querySelector("thead");
    let frame = 0;

    function update() {
      frame = 0;
      if (!thead || !scroller || !anchor) return;
      const line = anchor.getBoundingClientRect().top;
      const head = thead.getBoundingClientRect();
      const box = scroller.getBoundingClientRect();
      // Visible quand le vrai en-tête est passé sous la barre, et tant
      // qu'il reste des lignes du tableau dessous.
      setShown(head.bottom <= line && box.bottom > line + head.height * 2);
    }
    function onPageScroll() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    function onSideScroll() {
      if (ghost && scroller) ghost.scrollLeft = scroller.scrollLeft;
    }

    update();
    onSideScroll();
    window.addEventListener("scroll", onPageScroll, { passive: true });
    window.addEventListener("resize", onPageScroll);
    scroller.addEventListener("scroll", onSideScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onPageScroll);
      window.removeEventListener("resize", onPageScroll);
      scroller.removeEventListener("scroll", onSideScroll);
    };
  }, []);

  // Rendue visible, la copie doit être calée sur le défilement actuel.
  useEffect(() => {
    if (shown && ghostRef.current && scrollRef.current) {
      ghostRef.current.scrollLeft = scrollRef.current.scrollLeft;
    }
  }, [shown]);

  // Un seul bloc : l'ancre collante s'arrête avec le tableau.
  return (
    <div>
      {/* Hauteur nulle : l'ancre colle sous la barre sans pousser le
          tableau ; la copie de l'en-tête déborde dessous. */}
      <div ref={anchorRef} className="sticky z-10 h-0" style={{ top }}>
        <div
          ref={ghostRef}
          aria-hidden
          data-testid="library-table-sticky-header"
          className={cn(
            "overflow-hidden rounded-t-lg shadow-sm transition-opacity duration-150",
            shown ? "opacity-100" : "pointer-events-none invisible opacity-0",
          )}
        >
          {header}
        </div>
      </div>
      <div ref={scrollRef} className="overflow-x-auto rounded-lg bg-card shadow-xs">
        {children}
      </div>
    </div>
  );
}
