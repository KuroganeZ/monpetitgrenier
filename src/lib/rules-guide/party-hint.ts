// « Ta partie » pré-remplie : combien de joueurs autour de la table,
// d'après ce que l'app sait déjà. Logique pure.
//
// Deux sources, de la plus sûre à la moins sûre :
//   1. une partie en cours de ce jeu sur ce téléphone (le compteur de
//      points, gardé dans le navigateur) : ses joueurs ;
//   2. la soirée : les « oui », plus l'organisateur (calculé côté serveur,
//      server/nights.ts).
// Rien n'est appliqué d'office : la feuille coche le nombre et dit d'où il
// vient ; « Voir mes règles » confirme.

/** Un nombre de joueurs suggéré, et sa provenance en clair. */
export type PartyHint = {
  joueurs: number;
  /** « D'après la soirée « Soirée jeux » : 4 oui + l'organisateur ». */
  source: string;
};

/** La clé du brouillon de partie en cours d'un jeu (components/play/live-play-form.tsx). */
export function liveDraftKey(gameId: string): string {
  return `mpg:partie-en-cours:${gameId}`;
}

/** Les joueurs d'un brouillon de partie en cours, ou null (absent, abîmé, vide). */
export function liveDraftPlayers(raw: string | null): number | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as { lines?: unknown };
    return Array.isArray(data.lines) && data.lines.length > 0 ? data.lines.length : null;
  } catch {
    return null;
  }
}

/** La provenance d'un nombre tiré d'une partie en cours. */
export function liveDraftHint(players: number): PartyHint {
  return {
    joueurs: players,
    source: `D'après la partie en cours : ${players} joueur${players > 1 ? "s" : ""}`,
  };
}

/** La provenance d'un nombre tiré d'une soirée : « oui » + l'organisateur. */
export function nightHint(title: string, yes: number): PartyHint {
  return {
    joueurs: yes + 1,
    source: `D'après la soirée « ${title} » : ${yes} oui + l'organisateur`,
  };
}

/**
 * Ce que la feuille fait d'une suggestion : le nombre à cocher (ou "" s'il
 * sort des limites du jeu) et la phrase à afficher sous la question.
 */
export function applyHint(
  hint: PartyHint,
  choices: number[],
): { value: string; note: string } {
  if (choices.includes(hint.joueurs)) return { value: String(hint.joueurs), note: hint.source };
  const lo = Math.min(...choices);
  const hi = Math.max(...choices);
  const range = lo === hi ? `à ${lo}` : `de ${lo} à ${hi}`;
  return { value: "", note: `${hint.source}. Ce jeu se joue ${range} : choisis le nombre de joueurs.` };
}
