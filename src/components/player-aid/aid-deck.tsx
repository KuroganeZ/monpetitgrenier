// Un paquet de fiches : au téléphone on les balaie une à une, sur grand
// écran elles sont toutes visibles en colonnes.
//
// Le balayage est celui du navigateur (scroll-snap) : il reste fluide et
// suit le doigt sans une ligne de JavaScript. Le script ne sert qu'à tenir
// les pastilles à jour et à sauter à une fiche.

"use client";

import { useRef, useState, type MouseEvent, type ReactNode } from "react";
import { BookMarked, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type AidCard = {
  id: string;
  label: string;
  icon: ReactNode;
  content: ReactNode;
  /** Page du livret où retrouver cette fiche. */
  page?: number;
};

type Props = {
  cards: AidCard[];
  /** Décalage des pastilles collantes, sous ce qui est déjà collé en haut. */
  stickyTop?: string;
  /** Le premier livret du jeu, si on peut le montrer ici. */
  rulebook?: { href: string; title: string };
  /** Sur grand écran, ouvre le livret à côté des fiches (mode table). */
  sidePanel?: boolean;
};

export function AidDeck({
  cards,
  stickyTop = "top-0",
  rulebook,
  sidePanel = false,
}: Props) {
  const [active, setActive] = useState(0);
  // null : panneau fermé. Sinon, la page à montrer (1 pour le début).
  const [panelPage, setPanelPage] = useState<number | null>(null);
  const panelOpen = panelPage != null && rulebook != null;
  const scroller = useRef<HTMLDivElement>(null);
  const nav = useRef<HTMLElement>(null);

  function revealPill(index: number) {
    const bar = nav.current;
    const pill = bar?.children[index] as HTMLElement | undefined;
    if (!bar || !pill) return;
    // scrollIntoView ferait aussi défiler la page : on ne bouge que la barre.
    bar.scrollLeft = pill.offsetLeft - (bar.clientWidth - pill.clientWidth) / 2;
  }

  function handleScroll() {
    const el = scroller.current;
    if (!el || el.clientWidth === 0) return;
    // Une fiche fait la largeur du paquet, à l'espacement près (12 px).
    const index = Math.round(el.scrollLeft / (el.clientWidth + 12));
    if (index !== active) {
      setActive(index);
      revealPill(index);
    }
  }

  function goTo(index: number) {
    const el = scroller.current;
    const card = el?.children[index] as HTMLElement | undefined;
    if (!el || !card) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({
      left: card.offsetLeft - el.offsetLeft,
      behavior: calm ? "auto" : "smooth",
    });
  }

  function openPage(event: MouseEvent, page: number) {
    // Au téléphone, le lien s'ouvre dans la visionneuse : rien à intercepter.
    if (!sidePanel || !window.matchMedia("(min-width: 1024px)").matches) return;
    event.preventDefault();
    setPanelPage(page);
  }

  const deck = (
    <div className="flex min-w-0 flex-1 flex-col gap-3">
      {rulebook && sidePanel && !panelOpen ? (
        <div className="hidden justify-end lg:flex">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setPanelPage(1)}
          >
            <BookMarked />
            Ouvrir le livret à côté
          </Button>
        </div>
      ) : null}

      {cards.length > 1 ? (
        <nav
          ref={nav}
          aria-label="Fiches"
          className={cn(
            "sticky z-10 -mx-1 flex gap-2 overflow-x-auto bg-ground px-1 py-1 [scrollbar-width:none] lg:hidden",
            stickyTop,
          )}
        >
          {cards.map((card, index) => (
            <button
              key={card.id}
              type="button"
              aria-current={index === active ? "true" : undefined}
              onClick={() => goTo(index)}
              className={cn(
                "inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition",
                index === active
                  ? "border-mustard-500 bg-mustard-100 text-mustard-900 dark:bg-mustard-300/15 dark:text-mustard-200"
                  : "bg-card text-muted-foreground",
              )}
            >
              {card.icon}
              {card.label}
            </button>
          ))}
        </nav>
      ) : null}

      <div
        ref={scroller}
        onScroll={handleScroll}
        // Atteignable au clavier : les flèches font défiler le paquet.
        tabIndex={0}
        role="region"
        aria-label="Fiches de l'aide de jeu"
        className={cn(
          "relative flex items-start gap-3 overflow-x-auto outline-none [scrollbar-width:none] snap-x snap-mandatory focus-visible:ring-2 focus-visible:ring-ring",
          "lg:block lg:snap-none lg:overflow-visible",
          !panelOpen && cards.length > 1 && "lg:columns-2 lg:gap-6",
          !panelOpen && cards.length > 2 && "2xl:columns-3",
        )}
      >
        {cards.map((card) => (
          <article
            key={card.id}
            id={card.id}
            className="w-full shrink-0 snap-start space-y-3 rounded-xl border bg-card p-4 shadow-paper lg:mb-6 lg:break-inside-avoid"
          >
            <h3 className="flex items-center gap-2 font-heading text-lg font-bold">
              {card.icon}
              {card.label}
            </h3>
            {card.content}
            {card.page && rulebook ? (
              <a
                href={`${rulebook.href}#page=${card.page}`}
                target="_blank"
                rel="noreferrer"
                onClick={(event) => openPage(event, card.page ?? 1)}
                className="inline-flex min-h-9 items-center gap-1.5 text-sm text-muted-foreground underline-offset-2 hover:underline"
              >
                <BookMarked className="size-3.5" aria-hidden />
                Livret, page {card.page}
              </a>
            ) : null}
          </article>
        ))}
      </div>
    </div>
  );

  if (!panelOpen) return deck;

  return (
    <div className="flex items-start gap-6">
      {deck}
      <aside
        aria-label={rulebook.title}
        className={cn(
          "sticky hidden h-[calc(100dvh-5rem)] w-1/2 shrink-0 flex-col gap-2 lg:flex",
          stickyTop,
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-sm font-medium">{rulebook.title}</p>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Fermer le livret"
            onClick={() => setPanelPage(null)}
          >
            <X />
          </Button>
        </div>
        {/* La clé recharge le cadre : changer seulement le « #page= » d'un
            PDF déjà ouvert ne le fait pas bouger. */}
        <iframe
          key={panelPage}
          title={rulebook.title}
          src={`${rulebook.href}#page=${panelPage}`}
          className="min-h-0 w-full flex-1 rounded-lg border bg-card"
        />
      </aside>
    </div>
  );
}
