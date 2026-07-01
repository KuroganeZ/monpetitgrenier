// Mocks d'aides de jeu (slice 1 : socle lecture sans DB).
//
// Registre indexé par slug de jeu → aide. getPlayerAidMock() sert la fiche
// jeu tant que la persistance (V2) n'existe pas. Remplacé par un vrai
// getPlayerAid(gameId) quand le modèle PlayerAid sera en place.

import type { PlayerAid } from "@/lib/validation/player-aid";

export const DUNE_IMPERIUM_AID: PlayerAid = {
  pitch: "Deckbuilding + placement d'agents dans l'univers de Dune.",
  objective: "Premier joueur à 10 points de victoire.",
  turnOrder: [
    {
      title: "Tour de joueur",
      summary: "Jouer 1 carte pour placer un agent, OU faire Recall.",
      detail:
        "On alterne dans le sens horaire jusqu'à ce que tous aient placé leurs agents et fait Recall.",
    },
    {
      title: "Révélation",
      summary: "Révéler sa main restante, cumuler Persuasion et Épée.",
      detail:
        "La Persuasion sert à acquérir des cartes ; l'Épée renforce ta présence au conflit si tu y engages des troupes.",
    },
    { title: "Conflit", summary: "Résoudre le conflit du tour, distribuer les récompenses." },
  ],
  actions: [
    {
      name: "Placer un agent",
      category: "principale",
      effect: "Activer l'espace ciblé (ressource, combat ou intrigue).",
      prereq: "Jouer une carte affichant l'icône de la zone.",
      commonMistake: "Oublier de payer le coût de l'espace avant de résoudre.",
    },
    {
      name: "Acheter une carte",
      category: "bonus",
      effect: "Dépenser sa Persuasion révélée pour prendre une carte du marché.",
      cost: "Persuasion cumulée à la révélation.",
    },
    {
      name: "Recall",
      category: "finDeTour",
      effect: "Récupérer ses agents et révéler sa main.",
      limit: "Renonce à placer d'autres agents ce tour.",
    },
  ],
  faq: [
    { q: "Deux agents au même endroit ?", a: "Non, un espace = 1 agent, sauf effet contraire." },
    { q: "L'Épée compte hors conflit ?", a: "Non, uniquement si tu engages des troupes au conflit." },
  ],
  tableNotes: [
    "Payer le coût d'un espace AVANT de le résoudre.",
    "Persuasion = acheter, Épée = combattre. À ne pas confondre.",
  ],
};

export const ROOT_AID: PlayerAid = {
  pitch: "Wargame asymétrique : 4 factions aux règles différentes.",
  objective: "Atteindre 30 points de victoire (voies variables selon la faction).",
  turnOrder: [
    { title: "Aube (Birdsong)", summary: "Actions de préparation propres à ta faction." },
    { title: "Jour (Daylight)", summary: "Actions principales : déplacer, combattre, bâtir, jouer des cartes." },
    { title: "Crépuscule (Evening)", summary: "Marquer des points, piocher, recruter." },
  ],
  actions: [
    {
      name: "Combattre",
      category: "principale",
      effect: "2 dés : chaque camp inflige un nombre de touches égal à SON plus haut dé.",
      commonMistake: "Le défenseur inflige aussi des dégâts, même sans avoir l'initiative.",
    },
    {
      name: "Se déplacer",
      category: "principale",
      effect: "Bouger ≥1 pion vers une clairière adjacente que tu contrôles (départ OU arrivée).",
      prereq: "Contrôler la clairière de départ ou d'arrivée.",
    },
    {
      name: "Embuscade",
      category: "reaction",
      effect: "Jouer une carte Ambush pour infliger 2 touches avant le combat.",
      limit: "Annulée par une contre-embuscade adverse.",
    },
  ],
  faq: [
    {
      q: "Qui contrôle une clairière ?",
      a: "Celui qui y a le plus de pions (guerriers + bâtiments + jetons). Égalité = personne.",
    },
  ],
  tableNotes: [
    "Contrôle = strictement PLUS de pions qu'aucun autre joueur.",
    "Le défenseur riposte toujours.",
  ],
};

const REGISTRY: Record<string, PlayerAid> = {
  "dune-imperium": DUNE_IMPERIUM_AID,
  root: ROOT_AID,
};

/** Aide mockée pour un jeu (par slug), ou null si aucune. */
export function getPlayerAidMock(game: { slug: string }): PlayerAid | null {
  return REGISTRY[game.slug] ?? null;
}
