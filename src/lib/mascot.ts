// Griotte, la mascotte — logique pure.
//
// Un petit pion rouge à foulard moutarde, dessiné dans la même veine que
// les dés des joueurs (trait d'encre épais, aplats francs, gants blancs).
// Les joueurs sont des dés ; elle est le pion qui tient la maison : elle
// accueille, range, et connaît les règles. C'est aussi le visage du bot de
// règles.
//
// Ses humeurs sont des images fixes (public/mascotte/<humeur>.webp, 320 px,
// fond transparent), découpées d'une planche fournie pour le projet. Une
// humeur par situation : on ne la change pas au hasard, pour qu'elle
// veuille toujours dire la même chose.

/** Son prénom, à un seul endroit : l'écran et les consignes du bot le lisent ici. */
export const MASCOT_NAME = "Griotte";

/** Ses humeurs, et ce qu'on y voit (texte de remplacement des images). */
export const MASCOT_MOODS = {
  joie: "saute de joie, les poings levés",
  cool: "en lunettes noires, montre du doigt",
  loupe: "cherche à la loupe",
  dodo: "somnole en bonnet de nuit, un oreiller dans les bras",
  amour: "a des cœurs à la place des yeux",
  guerriere: "brandit une épée, bandeau sur le front",
  course: "court à toutes jambes",
  dandy: "en haut-de-forme et monocle, canne à la main",
  surprise: "est saisie de surprise",
  colere: "fulmine, de la fumée au-dessus de la tête",
  zen: "médite, les yeux fermés",
  reflexion: "réfléchit, la main au menton",
  archere: "bande son arc, chapeau à plume sur la tête",
  magicienne: "agite une baguette, chapeau pointu sur la tête",
  determinee: "serre les poings, l'air décidé",
  panique: "se tient la tête, affolée",
  foot: "tape dans un ballon",
  etoile: "serre une étoile contre elle",
  fete: "souffle dans une langue de belle-mère, chapeau de fête sur la tête",
} as const;

export type MascotMood = keyof typeof MASCOT_MOODS;

/** L'image d'une humeur. */
export function mascotImage(mood: MascotMood): string {
  return `/mascotte/${mood}.webp`;
}

/** Ce que dit l'image à un lecteur d'écran. */
export function mascotAlt(mood: MascotMood): string {
  return `${MASCOT_NAME} ${MASCOT_MOODS[mood]}`;
}

/**
 * L'humeur de Griotte à côté d'une réponse du bot de règles :
 *   - elle réfléchit quand la réponse sort du livret (« Hors du livret : »,
 *     cf. les consignes du bot) : ce n'est pas une règle officielle ;
 *   - sinon elle montre du doigt : c'est dans le livret, page à l'appui.
 */
export function botAnswerMood(answer: string): MascotMood {
  return /hors du (livret|guide)/i.test(answer) ? "reflexion" : "cool";
}
