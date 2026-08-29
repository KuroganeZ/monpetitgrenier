// Normalisation d'un prénom de joueur — une seule définition pour toute l'app.
//
// Trois endroits en avaient besoin et n'étaient pas d'accord :
//   - l'avatar, qui veut le même bonhomme pour « Marc » et « marc » ;
//   - le carnet d'amis, dont l'unicité repose dessus ;
//   - le classement, qui regroupait avec `trim().toLowerCase()` seulement —
//     donc « Chloé » et « Chloe » y comptaient comme deux personnes.
//
// C'est la troisième occurrence, le seuil du projet pour factoriser.
//
// Ce que la normalisation fait, et ne fait pas : elle rapproche les
// graphies d'un même prénom. Elle ne devine pas que « Alex » et
// « Alexandre » sont la même personne — ça, seul le propriétaire le sait,
// et c'est ce à quoi sert le rattachement manuel au carnet.

/** Vrai si le caractère est un diacritique combinant (U+0300 à U+036F). */
function isCombiningMark(char: string): boolean {
  const code = char.charCodeAt(0);
  return code >= 0x0300 && code <= 0x036f;
}

/**
 * Clé de comparaison d'un prénom : sans espaces de bord, en minuscules,
 * sans accents. « Chloé », « chloe » et «  CHLOÉ  » donnent tous `chloe`.
 *
 * On décompose en NFD puis on retire les diacritiques un par un plutôt
 * qu'avec une expression régulière : la classe de caractères combinants
 * s'écrit avec des codes qui se copient mal d'un fichier à l'autre, et un
 * `charCodeAt` se relit sans deviner.
 */
export function normalizePlayerName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .split("")
    .filter((char) => !isCombiningMark(char))
    .join("");
}
