// Couleurs stables pour les tags / types de jeux.
//
// Chaque tag reçoit une couleur déterministe basée sur un hash de son nom :
// même nom = même couleur. Pas de configuration utilisateur.
//
// Les classes retournées sont conçues pour être utilisées sur un Badge
// (background pastel + texte foncé en clair, inverse en dark).

const PALETTE = [
  "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200",
  "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200",
  "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-200",
  "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200",
  "bg-pink-100 text-pink-800 dark:bg-pink-950 dark:text-pink-200",
  "bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-200",
  "bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-200",
  "bg-lime-100 text-lime-800 dark:bg-lime-950 dark:text-lime-200",
];

/** Hash basique mais stable d'une chaîne. */
function hashString(s: string): number {
  let hash = 0;
  for (let i = 0; i < s.length; i++) {
    hash = (hash << 5) - hash + s.charCodeAt(i);
    hash |= 0; // force int32
  }
  return Math.abs(hash);
}

/** Retourne les classes Tailwind pour le badge d'un tag, basé sur son nom. */
export function typeColorClasses(name: string): string {
  return PALETTE[hashString(name) % PALETTE.length];
}
