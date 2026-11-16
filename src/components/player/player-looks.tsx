// Les jetons des amis, à portée de tous les avatars.
//
// Un avatar ne reçoit qu'un prénom (une ligne de score, un invité de
// soirée, un emprunteur…). Pour qu'il retrouve le jeton de cet ami — son
// dé, sa couleur, son initiale, sa couronne — sans faire passer ces
// données de page en composant à travers une quinzaine d'écrans, le
// layout du propriétaire les charge une fois et les pose ici.
//
// Ce n'est pas un état global : rien ne s'y modifie côté navigateur. Ce
// sont des données du serveur, en lecture seule, rafraîchies à chaque
// rendu du layout.
//
// Hors de ce fournisseur (pages des invités, pages publiques), il n'y a
// pas de carnet : chaque avatar retombe sur un jeton neutre, dé tiré du
// prénom. Les prénoms du carnet ne partent donc jamais chez un invité.

"use client";

import { createContext, useContext } from "react";
import type { PlayerLook } from "@/lib/player-look";
import { normalizePlayerName } from "@/lib/player-name";

type Looks = Record<string, PlayerLook>;

const PlayerLooksContext = createContext<Looks>({});

export function PlayerLooksProvider({
  looks,
  children,
}: {
  looks: Looks;
  children: React.ReactNode;
}) {
  return (
    <PlayerLooksContext.Provider value={looks}>
      {children}
    </PlayerLooksContext.Provider>
  );
}

/** Le jeton de l'ami qui porte ce prénom, ou null s'il n'est pas au carnet. */
export function usePlayerLook(name: string): PlayerLook | null {
  const looks = useContext(PlayerLooksContext);
  return looks[normalizePlayerName(name)] ?? null;
}
