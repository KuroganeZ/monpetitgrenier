// Le nom court d'un tag — logique pure.
//
// Les tags par défaut portent leur traduction ou une précision entre
// parenthèses : « Placement d'ouvriers (worker placement) », « Gestion de
// main / hand management ». Utile sur la fiche et dans les réglages, trop
// long sur une ligne de tableau ou une carte : là, on ne garde que ce qui
// précède la première parenthèse ou la première barre oblique.
//
// Le nom complet reste dans l'infobulle et sur la fiche du jeu.

/** « Gestion de main / hand management » → « Gestion de main ». */
export function shortTagName(name: string): string {
  // La barre oblique doit être entourée d'espaces : « Roll & write / flip
  // & write » se coupe, « 4X/stratégie » non.
  const cut = name.split(/\s+\/\s+|\s*\(/)[0]?.trim();
  return cut || name.trim();
}
