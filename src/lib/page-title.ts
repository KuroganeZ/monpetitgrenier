// Titre de l'onglet d'une page : « Partie — Contexte — Mon Petit Grenier ».
//
// Chaque page a son propre titre : c'est ce que lisent l'onglet du
// navigateur, l'historique, le sélecteur d'apps du téléphone et le lecteur
// d'écran à l'arrivée sur la page (WCAG 2.4.2). Le plus précis d'abord,
// le nom de l'app en dernier.

export const APP_NAME = "Mon Petit Grenier";

export function pageTitle(...parts: (string | null | undefined)[]): string {
  return [...parts.filter((p): p is string => Boolean(p)), APP_NAME].join(" — ");
}
