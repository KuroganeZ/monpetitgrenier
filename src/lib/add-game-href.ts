// Liens entre les pages d'ajout d'un jeu (/library/new, l'étape
// « Vérifie », la saisie à la main). Elles se passent les mêmes
// paramètres d'URL : le nom cherché et le jeu de base d'une extension.

type AddGameParams = {
  /** Id du jeu de base : le jeu ajouté deviendra son extension. */
  extensionOf?: string | null;
  /** Nom choisi dans la recherche (étape « Vérifie » seulement). */
  name?: string;
};

export function addGameHref(path: string, params: AddGameParams = {}): string {
  const search = new URLSearchParams();
  if (params.name) search.set("name", params.name);
  if (params.extensionOf) search.set("extensionOf", params.extensionOf);
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}
