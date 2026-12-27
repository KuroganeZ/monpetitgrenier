// Une liste (ou une grille) qui se réarrange en douceur : quand on filtre,
// trie ou retire un élément, les autres glissent jusqu'à leur nouvelle
// place au lieu de sauter ; ce qui arrive apparaît, ce qui part se replie.
//
// Les enfants gardent leur clé React (l'id du jeu, de la fiche…) : c'est
// elle qui dit à Motion quel élément est le même d'un rendu à l'autre. Ils
// restent rendus par le serveur ; seul l'emballage est un Client Component.
//
// Au premier affichage, rien ne bouge (initial={false}) : seuls les
// changements s'animent. En mouvement réduit, aucune sortie visuelle différée.

"use client";

import { Children, isValidElement } from "react";
import { AnimatePresence, useIsPresent, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { INSTANT, LAYOUT_SPRING } from "./springs";

type Props = {
  children: React.ReactNode;
  className?: string;
  /** Balise du conteneur : une grille de cartes (div) ou une liste (ul). */
  as?: "div" | "ul" | "ol";
  /** Classes de l'emballage de chaque élément (li dans une liste). */
  itemClassName?: string;
  /** Les éléments qui partent se replient en hauteur (liste) plutôt que de rétrécir (grille). */
  collapse?: boolean;
};

export function AnimatedList({ children, className, as = "div", itemClassName, collapse = false }: Props) {
  const reduce = useReducedMotion();
  const Container = as === "div" ? m.div : as === "ul" ? m.ul : m.ol;
  return (
    <Container className={className}>
      <AnimatePresence initial={false} mode="popLayout">
        {Children.map(children, (child) =>
          isValidElement(child) ? (
            <Item key={child.key ?? undefined} li={as !== "div"} className={itemClassName} collapse={collapse} reduce={!!reduce}>
              {child}
            </Item>
          ) : null,
        )}
      </AnimatePresence>
    </Container>
  );
}

function Item({
  li,
  className,
  collapse,
  reduce,
  children,
}: {
  li: boolean;
  className?: string;
  collapse: boolean;
  reduce: boolean;
  children: React.ReactNode;
}) {
  // Pendant qu'il part, l'élément n'est plus là pour personne : ni le
  // lecteur d'écran, ni le doigt (inert), seulement pour l'œil.
  const present = useIsPresent();
  const Tag = li ? m.li : m.div;
  return (
    <Tag
      layout={reduce ? false : "position"}
      className={className}
      aria-hidden={present ? undefined : true}
      inert={!present}
      initial={reduce ? false : collapse ? { opacity: 0, height: 0 } : { opacity: 0, scale: 0.88 }}
      animate={collapse ? { opacity: 1, height: "auto" } : { opacity: 1, scale: 1 }}
      exit={reduce ? { opacity: 0, transition: INSTANT } : collapse ? { opacity: 0, height: 0 } : { opacity: 0, scale: 0.88 }}
      transition={reduce ? INSTANT : LAYOUT_SPRING}
    >
      {children}
    </Tag>
  );
}
