// Qui vient déjà, en une phrase, pour l'accueil d'un invité.

/** « Léa », « Léa et Max », « Léa, Max et 3 autres ». */
export function whoIsComing(names: string[]): string {
  if (names.length === 0) return "";
  if (names.length === 1) return `${names[0]} vient`;
  if (names.length === 2) return `${names[0]} et ${names[1]} viennent`;
  const rest = names.length - 2;
  return `${names[0]}, ${names[1]} et ${rest} autre${rest > 1 ? "s" : ""} viennent`;
}
