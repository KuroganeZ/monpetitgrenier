// Tags automatiques depuis BoardGameGeek — logique pure.
//
// BGG classe chaque jeu par catégories (« Fantasy », « Economic »…) et
// mécaniques (« Worker Placement », « Set Collection »…), en anglais.
// On les traduit vers les tags DÉJÀ créés dans les Paramètres, jamais
// vers des tags nouveaux : chaque règle vise une catégorie de tag et des
// débuts de nom (« pose d'ouvriers », « worker »…), comparés sans
// accents ni majuscules. Un tag renommé « Pose d'ouvriers (worker
// placement) » est donc toujours trouvé ; un tag supprimé n'est plus
// proposé.
//
// Quelques styles se déduisent aussi des faits du jeu : deux joueurs
// seulement → Duel, une partie de 30 min ou moins → Filler, un poids BGG
// de 3,5 ou plus → Expert, un poids léger pour les 10 ans → Familial.

import type { GameTypeCategory } from "@prisma/client";

type Target = { category: GameTypeCategory; starts: string[] };

const t = (category: GameTypeCategory, ...starts: string[]): Target => ({ category, starts });

/** Mécaniques BGG → tags. */
const MECHANICS: Record<string, Target[]> = {
  "Deck, Bag, and Pool Building": [t("MECHANIC", "deckbuilding", "deck building", "bag building"), t("TYPE", "deckbuilding", "deck building")],
  "Worker Placement": [t("MECHANIC", "pose d'ouvriers", "placement d'ouvriers", "worker"), t("TYPE", "placement d'ouvriers", "pose d'ouvriers", "worker")],
  "Worker Placement, Different Worker Types": [t("MECHANIC", "pose d'ouvriers", "placement d'ouvriers", "worker"), t("TYPE", "placement d'ouvriers", "pose d'ouvriers", "worker")],
  "Open Drafting": [t("MECHANIC", "draft"), t("TYPE", "draft")],
  "Closed Drafting": [t("MECHANIC", "draft"), t("TYPE", "draft")],
  "Area Majority / Influence": [t("TYPE", "controle de zone", "area control")],
  "Auction/Bidding": [t("MECHANIC", "enchere", "auction")],
  "Auction: Dutch": [t("MECHANIC", "enchere", "auction")],
  "Auction: English": [t("MECHANIC", "enchere", "auction")],
  "Auction: Sealed Bid": [t("MECHANIC", "enchere", "auction")],
  "Auction: Turn Order Until Pass": [t("MECHANIC", "enchere", "auction")],
  "Set Collection": [t("MECHANIC", "collection d'ensembles", "set collection")],
  "Hand Management": [t("MECHANIC", "gestion de main", "hand management")],
  "Grid Movement": [t("MECHANIC", "mouvement sur grille", "grid movement")],
  "Hidden Roles": [t("MECHANIC", "role cache", "hidden role"), t("TYPE", "deduction", "social deduction")],
  "Traitor Game": [t("MECHANIC", "role cache", "hidden role")],
  Deduction: [t("TYPE", "deduction", "social deduction")],
  Memory: [t("MECHANIC", "memoire", "memory")],
  Negotiation: [t("MECHANIC", "negociation", "negotiation")],
  Trading: [t("MECHANIC", "negociation", "trading")],
  Voting: [t("MECHANIC", "vote", "voting")],
  "Push Your Luck": [t("MECHANIC", "push your luck", "stop ou encore")],
  "Action Queue": [t("MECHANIC", "programmation", "programmed")],
  "Programmed Movement": [t("MECHANIC", "programmation", "programmed")],
  "Simultaneous Action Selection": [t("MECHANIC", "simultaneous", "actions simultanees")],
  "Legacy Game": [t("MECHANIC", "campagne evolutive", "legacy"), t("TYPE", "legacy")],
  "Communication Limits": [t("MECHANIC", "communication limitee", "communication")],
  "Roll / Spin and Move": [t("TYPE", "roll & move", "roll and move")],
  "Paper-and-Pencil": [t("TYPE", "roll & write", "roll and write")],
  "Cooperative Game": [t("STYLE", "cooperatif", "cooperative")],
  "Semi-Cooperative Game": [t("STYLE", "semi-cooperatif", "semi-cooperative")],
  Storytelling: [t("TYPE", "narratif", "storytelling")],
  "Narrative Choice / Paragraph": [t("TYPE", "narratif", "storytelling")],
};

const WAR = [t("THEME", "guerre", "militaire")];
const HISTORY = [t("THEME", "historique")];

/** Catégories BGG → tags. */
const CATEGORIES: Record<string, Target[]> = {
  Fantasy: [t("THEME", "fantasy")],
  "Science Fiction": [t("THEME", "science-fiction", "science fiction", "sf")],
  "Space Exploration": [t("THEME", "espace")],
  Horror: [t("THEME", "horreur")],
  Zombies: [t("THEME", "horreur")],
  "Murder/Mystery": [t("THEME", "enquete")],
  Deduction: [t("TYPE", "deduction", "social deduction")],
  Economic: [t("THEME", "gestion")],
  "Industry / Manufacturing": [t("THEME", "gestion")],
  "City Building": [t("THEME", "city-building", "city building")],
  Farming: [t("THEME", "ferme", "agriculture")],
  Animals: [t("THEME", "nature")],
  Environmental: [t("THEME", "nature")],
  Sports: [t("THEME", "sport")],
  Wargame: [t("TYPE", "wargame"), t("STYLE", "wargame")],
  "World War I": WAR,
  "World War II": WAR,
  "Modern Warfare": WAR,
  Napoleonic: WAR,
  "Civil War": WAR,
  "American Civil War": WAR,
  "American Revolutionary War": WAR,
  "Vietnam War": WAR,
  "Korean War": WAR,
  Ancient: HISTORY,
  Medieval: HISTORY,
  Renaissance: HISTORY,
  "Age of Reason": HISTORY,
  "Post-Napoleonic": HISTORY,
  "American West": HISTORY,
  Prehistoric: HISTORY,
  "Party Game": [t("TYPE", "party game"), t("STYLE", "party game")],
  "Abstract Strategy": [t("TYPE", "abstrait"), t("STYLE", "abstrait")],
  "Action / Dexterity": [t("TYPE", "dexterite", "dexterity", "adresse")],
  "Children's Game": [t("STYLE", "familial")],
};

export type BggTagSource = {
  categories: string[];
  mechanics: string[];
  minPlayers: number;
  maxPlayers: number;
  maxPlayTime: number | null;
  minAge: number | null;
  /** Poids BGG, de 1 (léger) à 5 (lourd). */
  complexity: number | null;
};

export type ExistingTag = { id: string; name: string; category: GameTypeCategory };

/** « Rôle caché » → « role cache » : minuscules, sans accents, apostrophe droite. */
export function normalizeTagName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[’`]/g, "'")
    .toLowerCase()
    .trim();
}

function targetsFor(d: BggTagSource): Target[] {
  const out: Target[] = [];
  for (const m of d.mechanics) out.push(...(MECHANICS[m] ?? []));
  for (const c of d.categories) out.push(...(CATEGORIES[c] ?? []));
  if (d.maxPlayers === 2 && d.minPlayers <= 2) out.push(t("STYLE", "duel"));
  if (d.maxPlayTime != null && d.maxPlayTime > 0 && d.maxPlayTime <= 30) out.push(t("STYLE", "filler"));
  if (d.complexity != null && d.complexity >= 3.5) out.push(t("STYLE", "expert"));
  if (d.complexity != null && d.complexity > 0 && d.complexity <= 1.8 && (d.minAge ?? 0) <= 10) {
    out.push(t("STYLE", "familial"));
  }
  return out;
}

/**
 * Les ids des tags existants qui conviennent à ce jeu d'après BGG, sans
 * doublon. Vide si rien ne correspond.
 */
export function suggestTagIds(d: BggTagSource, tags: ExistingTag[]): string[] {
  const ids = new Set<string>();
  const named = tags.map((tag) => ({ ...tag, norm: normalizeTagName(tag.name) }));
  for (const target of targetsFor(d)) {
    for (const tag of named) {
      if (tag.category === target.category && target.starts.some((s) => tag.norm.startsWith(s))) {
        ids.add(tag.id);
      }
    }
  }
  return [...ids];
}
