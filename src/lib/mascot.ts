// Griotte, la mascotte — logique pure.
//
// Un petit pion rouge à foulard moutarde, dessiné dans la même veine que
// les dés des joueurs (trait d'encre épais, aplats francs, gants blancs).
// Les joueurs sont des dés ; elle est le pion qui tient la maison : elle
// accueille, range, et connaît les règles. C'est aussi le visage du bot de
// règles.
//
// Les 19 humeurs historiques (public/mascotte/<humeur>.webp) restent
// disponibles en réserve. Les usages courants passent par les six états
// Club 57 et l'icône compacte définis plus bas.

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
 * Club 57 : une mascotte, six gestes fonctionnels.
 * Les illustrations historiques restent en réserve ; aucune ne constitue
 * un indice de fiabilité d'une règle.
 */
export const MASCOT_STATES = {
  accueillir: "salue chaleureusement",
  chercher: "cherche à la loupe",
  expliquer: "présente un livret de règles",
  verifier: "réfléchit en souriant, la main au menton",
  reussir: "célèbre une réussite",
  rassurer: "sourit et tend une main",
} as const;

export type MascotState = keyof typeof MASCOT_STATES;
export type MascotSprite = MascotState | "icone";

/** Au format compact, seule la tête reste lisible ; l'état est dit en texte. */
export function mascotPresentation(state: MascotState, size: number) {
  const sprite: MascotSprite = size < 64 ? "icone" : state;
  return {
    sprite,
    src: `/mascotte/club57/${sprite}.webp`,
    alt: sprite === "icone" ? MASCOT_NAME : `${MASCOT_NAME} ${MASCOT_STATES[state]}`,
  };
}

/**
 * Seule une preuve structurée, déjà fournie par le moteur, permet
 * d'afficher l'état Expliquer. Le texte libre du bot (même s'il contient
 * une citation) ne constitue pas un signal de confiance.
 */
export function mascotForRuleProof(proof: "established" | "insufficient" | "unverified"): MascotState {
  return proof === "established" ? "expliquer" : "verifier";
}
