// Liste des tags par défaut, à charger via le bouton "Charger les tags
// par défaut" dans /settings.
//
// Le bouton est destructif côté serveur (efface tous les tags existants
// puis insère cette liste). Les associations Game ↔ Tag sont aussi
// supprimées via la relation many-to-many : il faudra re-tagger les
// jeux manuellement après seed.
//
// Note : certains tags apparaissent dans plusieurs catégories (ex:
// "Party game" en TYPE et en STYLE). C'est volontaire — sens différent
// selon le contexte. L'unicité en DB porte sur (name, category).

import { GameTypeCategory } from "@prisma/client";

export type DefaultGameType = {
  name: string;
  category: GameTypeCategory;
  emoji: string;
};

export const DEFAULT_GAME_TYPES: DefaultGameType[] = [
  // ─── Type de jeu ──────────────────────────────────────────────────────
  { name: "Deckbuilding / deck construction", category: GameTypeCategory.TYPE, emoji: "🃏" },
  { name: "Engine building", category: GameTypeCategory.TYPE, emoji: "⚙️" },
  { name: "Drafting (draft de cartes)", category: GameTypeCategory.TYPE, emoji: "🤲" },
  { name: "Placement d'ouvriers (worker placement)", category: GameTypeCategory.TYPE, emoji: "👷" },
  { name: "Contrôle de zone / area control", category: GameTypeCategory.TYPE, emoji: "🗺️" },
  { name: "Dungeon crawler", category: GameTypeCategory.TYPE, emoji: "🐉" },
  { name: "Legacy / campagne", category: GameTypeCategory.TYPE, emoji: "📚" },
  { name: "Roll & write / flip & write", category: GameTypeCategory.TYPE, emoji: "✍️" },
  { name: "Roll & move (lancer et avancer)", category: GameTypeCategory.TYPE, emoji: "🎲" },
  { name: "Social deduction (Loup-Garou, Avalon…)", category: GameTypeCategory.TYPE, emoji: "🕵️" },
  { name: "Storytelling / narratif", category: GameTypeCategory.TYPE, emoji: "📖" },
  { name: "Wargame", category: GameTypeCategory.TYPE, emoji: "⚔️" },
  { name: "Dexterity (adresse)", category: GameTypeCategory.TYPE, emoji: "🎯" },
  { name: "Party game", category: GameTypeCategory.TYPE, emoji: "🎉" },
  { name: "Eurogame", category: GameTypeCategory.TYPE, emoji: "🏰" },
  { name: "Ameritrash / thématique", category: GameTypeCategory.TYPE, emoji: "🎬" },
  { name: "Abstrait", category: GameTypeCategory.TYPE, emoji: "⬛" },

  // ─── Mécaniques principales ───────────────────────────────────────────
  { name: "Gestion de ressources", category: GameTypeCategory.MECHANIC, emoji: "💎" },
  { name: "Pose d'ouvriers", category: GameTypeCategory.MECHANIC, emoji: "👷" },
  { name: "Enchères / auction", category: GameTypeCategory.MECHANIC, emoji: "🔨" },
  { name: "Draft de cartes", category: GameTypeCategory.MECHANIC, emoji: "🤲" },
  { name: "Programmation d'actions", category: GameTypeCategory.MECHANIC, emoji: "📋" },
  { name: "Simultaneous play (actions simultanées)", category: GameTypeCategory.MECHANIC, emoji: "⚡" },
  { name: "Push your luck (stop ou encore)", category: GameTypeCategory.MECHANIC, emoji: "🎰" },
  { name: "Collection d'ensembles / set collection", category: GameTypeCategory.MECHANIC, emoji: "🎴" },
  { name: "Deckbuilding / bag building", category: GameTypeCategory.MECHANIC, emoji: "🎒" },
  { name: "Gestion de main / hand management", category: GameTypeCategory.MECHANIC, emoji: "✋" },
  { name: "Mouvement sur grille / area movement", category: GameTypeCategory.MECHANIC, emoji: "🗾" },
  { name: "Rôle caché / hidden roles", category: GameTypeCategory.MECHANIC, emoji: "🎭" },
  { name: "Mémoire", category: GameTypeCategory.MECHANIC, emoji: "🧠" },
  { name: "Négociation / trading", category: GameTypeCategory.MECHANIC, emoji: "🤝" },
  { name: "Vote / voting", category: GameTypeCategory.MECHANIC, emoji: "🗳️" },

  // ─── Ambiance et style ────────────────────────────────────────────────
  { name: "Coopératif", category: GameTypeCategory.STYLE, emoji: "🫂" },
  { name: "Compétitif", category: GameTypeCategory.STYLE, emoji: "🥊" },
  { name: "Semi-coopératif", category: GameTypeCategory.STYLE, emoji: "⚖️" },
  { name: "Duel (2 joueurs uniquement)", category: GameTypeCategory.STYLE, emoji: "🤺" },
  { name: "Familial", category: GameTypeCategory.STYLE, emoji: "👨‍👩‍👧" },
  { name: "Expert (heavy)", category: GameTypeCategory.STYLE, emoji: "🧠" },
  { name: "Filler (petit jeu court)", category: GameTypeCategory.STYLE, emoji: "⏱️" },
  { name: "Party game", category: GameTypeCategory.STYLE, emoji: "🎉" },
  { name: "Thématique / narratif", category: GameTypeCategory.STYLE, emoji: "🎬" },
  { name: "Abstrait", category: GameTypeCategory.STYLE, emoji: "⬛" },
  { name: "Wargame / bataille", category: GameTypeCategory.STYLE, emoji: "⚔️" },

  // ─── Thème / univers ──────────────────────────────────────────────────
  { name: "Fantasy", category: GameTypeCategory.THEME, emoji: "🐲" },
  { name: "Science-fiction", category: GameTypeCategory.THEME, emoji: "🚀" },
  { name: "Historique", category: GameTypeCategory.THEME, emoji: "🏛️" },
  { name: "Modern / contemporain", category: GameTypeCategory.THEME, emoji: "🏙️" },
  { name: "Cyberpunk", category: GameTypeCategory.THEME, emoji: "🤖" },
  { name: "Post-apo", category: GameTypeCategory.THEME, emoji: "☢️" },
  { name: "Horreur / Lovecraft", category: GameTypeCategory.THEME, emoji: "👻" },
  { name: "Enquête / enquête policière", category: GameTypeCategory.THEME, emoji: "🔍" },
  { name: "Gestion / économique", category: GameTypeCategory.THEME, emoji: "💰" },
  { name: "City-building", category: GameTypeCategory.THEME, emoji: "🏗️" },
  { name: "Guerre / militaire", category: GameTypeCategory.THEME, emoji: "🪖" },
  { name: "Espace", category: GameTypeCategory.THEME, emoji: "🌌" },
  { name: "Ferme / agriculture", category: GameTypeCategory.THEME, emoji: "🌾" },
];

/** Libellé humain d'une catégorie pour affichage UI. */
export const CATEGORY_LABELS: Record<GameTypeCategory, string> = {
  TYPE: "Type de jeu",
  MECHANIC: "Mécaniques principales",
  STYLE: "Ambiance et style",
  THEME: "Thème / univers",
};

/** Émoji représentatif d'une catégorie (titre de section, etc.). */
export const CATEGORY_EMOJIS: Record<GameTypeCategory, string> = {
  TYPE: "🎲",
  MECHANIC: "⚙️",
  STYLE: "🎭",
  THEME: "🌍",
};

/** Ordre canonique d'affichage des catégories dans l'UI. */
export const CATEGORY_ORDER: GameTypeCategory[] = [
  GameTypeCategory.TYPE,
  GameTypeCategory.MECHANIC,
  GameTypeCategory.STYLE,
  GameTypeCategory.THEME,
];
