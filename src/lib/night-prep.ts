// « À réviser avant la soirée » — logique pure.
//
// Pour chaque jeu proposé, ce qu'on a sous la main pour en apprendre ou en
// expliquer les règles : le guide des règles, l'aide de jeu, une vidéo, le livret. Un jeu qui
// n'a rien est signalé : c'est celui qu'on découvrira à table, livret de
// la boîte en main.

export type RulesMaterial = {
  hasAid: boolean;
  hasGuide: boolean;
  videoCount: number;
  rulebookCount: number;
};

export const NO_MATERIAL: RulesMaterial = {
  hasAid: false,
  hasGuide: false,
  videoCount: 0,
  rulebookCount: 0,
};

/** Ce qu'on peut réviser, en mots : « guide », « aide de jeu », « vidéo », « livret ». */
export function prepParts(m: RulesMaterial): string[] {
  const parts: string[] = [];
  if (m.hasGuide) parts.push("guide des règles");
  if (m.hasAid) parts.push("aide de jeu");
  if (m.videoCount > 0) parts.push(m.videoCount > 1 ? `${m.videoCount} vidéos` : "vidéo");
  if (m.rulebookCount > 0) parts.push("livret");
  return parts;
}

/** Vrai s'il y a de quoi réviser ce jeu. */
export function hasMaterial(m: RulesMaterial): boolean {
  return prepParts(m).length > 0;
}

/**
 * Les jeux à réviser, les plus votés d'abord (ce sont ceux qu'on a le plus
 * de chances de sortir), puis par nom.
 */
export function sortForPrep<G extends { name: string; voteCount: number }>(
  games: G[],
): G[] {
  return [...games].sort(
    (a, b) => b.voteCount - a.voteCount || a.name.localeCompare(b.name, "fr"),
  );
}
