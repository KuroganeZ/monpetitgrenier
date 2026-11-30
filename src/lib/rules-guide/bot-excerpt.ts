// Extraits du guide des règles pour le bot — logique pure.
//
// Envoyer tout le guide à chaque question coûterait plus cher que le
// livret (un guide complet pèse des dizaines de milliers de tokens). On ne
// joint donc que les fiches qui parlent de la question, choisies ici, sans
// IA : les mots de la question (et de la précédente, pour « et pour le
// Vagabond ? ») sont cherchés dans les titres, accroches et contenus.
//
// Contrairement à la recherche de l'écran (search.ts), il ne faut pas que
// TOUS les mots soient trouvés : une question en langage courant contient
// des mots absents du guide. Chaque mot trouvé ajoute des points, d'autant
// plus qu'il est rare dans le guide : « scierie » désigne une fiche, alors
// que « fonctionne » apparaît partout.

import type { GuideBlock, RulesGuide } from "@/lib/validation/rules-guide";
import { blockTexts } from "@/lib/validation/rules-guide-values";
import { plainText } from "./inline";
import { fold } from "./search";

/** Au plus ce nombre de fiches jointes. */
export const EXCERPT_MAX_FICHES = 6;
/** Et au plus ce nombre de caractères (≈ 3 000 tokens). */
export const EXCERPT_MAX_CHARS = 12_000;

// Mots trop courants pour désigner une règle (déjà repliés : sans accents).
const STOP_WORDS = new Set(
  (
    "alors aussi autre autres avant avec avoir cela celle celui ceux cette comme comment " +
    "combien dans depuis donc elle elles encore entre etre fait faire faut leur leurs " +
    "lorsque mais meme moins notre nous peut peuvent plus pour pourquoi quand quel quelle " +
    "quelles quels quoi sans selon sont tour tous tout toute toutes tres vers votre vous " +
    "dois doit doivent est-ce jeu joueur joueurs partie regle regles"
  ).split(" "),
);

/**
 * Le guide en bref, quand aucune fiche ne correspond à la question et
 * qu'il n'y a pas de livret derrière : principe, but, déroulement et la
 * liste des fiches, pour que le bot puisse au moins orienter.
 */
export function guideOverview(guide: RulesGuide): string {
  const titles = new Map(guide.fiches.map((f) => [f.id, f.titre]));
  const titleOf = (id: string) => titles.get(id);
  const { jeu } = guide;
  const parts = [
    ...jeu.principe.map((p) => plainText(p, titleOf)),
    jeu.objectif ? `But : ${plainText(jeu.objectif, titleOf)}` : "",
    jeu.commentGagner ? `Comment gagner : ${plainText(jeu.commentGagner, titleOf)}` : "",
    guide.boucle.length
      ? `Déroulement :\n${guide.boucle.map((b, i) => `${i + 1}. ${plainText(b.texte, titleOf)}`).join("\n")}`
      : "",
    `Fiches du guide : ${guide.fiches.map((f) => f.titre).join(" ; ")}`,
  ];
  return parts.filter(Boolean).join("\n").slice(0, EXCERPT_MAX_CHARS);
}

/** Les mots utiles d'une question, repliés (sans accents ni casse). */
export function questionTokens(text: string): string[] {
  const words = fold(text)
    .split(/[^a-z0-9-]+/)
    .map((w) => w.replace(/^-+|-+$/g, ""))
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
  return [...new Set(words)];
}

/** Le mot et sa forme sans -s / -x final (pluriel simple). */
function variants(token: string): string[] {
  return token.length > 3 && /[sx]$/.test(token) ? [token, token.slice(0, -1)] : [token];
}

function has(haystack: string, token: string): boolean {
  return variants(token).some((v) => haystack.includes(v));
}

/**
 * Le texte des fiches du guide utiles à la question, prêt à joindre, ou
 * null si aucune fiche ne correspond. `previous` : la question d'avant.
 */
export function guideExcerpt(
  guide: RulesGuide,
  question: string,
  previous: string | null = null,
): string | null {
  const tokens = questionTokens(question);
  // Les mots de la question précédente comptent, mais moins.
  const context = previous ? questionTokens(previous).filter((t) => !tokens.includes(t)) : [];
  if (tokens.length === 0 && context.length === 0) return null;

  const titles = new Map(guide.fiches.map((f) => [f.id, f.titre]));
  const titleOf = (id: string) => titles.get(id);
  const text = (blocks: GuideBlock[]) =>
    blocks.flatMap(blockTexts).map((t) => plainText(t, titleOf)).join("\n");

  // Un terme du lexique cité dans la question désigne ses fiches.
  const fromLexicon = new Set<string>();
  for (const entry of guide.lexique) {
    const term = fold(entry.terme);
    if (tokens.some((t) => has(term, t))) entry.fiches.forEach((id) => fromLexicon.add(id));
  }

  const fiches = guide.fiches.map((f, order) => ({
    fiche: f,
    order,
    title: fold(f.titre),
    summary: fold(f.accroche ?? ""),
    essential: fold(text(f.essentiel)),
    detail: fold(text(f.detail)),
  }));
  // Rareté d'un mot : présent dans peu de fiches = poids fort.
  const rarity = (t: string) => {
    const df = fiches.filter((f) =>
      [f.title, f.summary, f.essential, f.detail].some((field) => has(field, t)),
    ).length;
    return df === 0 ? 0 : Math.log(1 + fiches.length / df);
  };
  const weights = new Map([...tokens, ...context].map((t) => [t, rarity(t)]));

  const scored = fiches
    .map(({ fiche, order, title, summary, essential, detail }) => {
      const weigh = (t: string) =>
        weights.get(t)! *
        ((has(title, t) ? 10 : 0) +
          (has(summary, t) ? 4 : 0) +
          (has(essential, t) ? 3 : 0) +
          (has(detail, t) ? 1 : 0));
      let score = tokens.reduce((sum, t) => sum + weigh(t), 0);
      score += context.reduce((sum, t) => sum + weigh(t) / 3, 0);
      if (fromLexicon.has(fiche.id)) score += 5;
      return { fiche, score, order };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score || a.order - b.order);

  const parts: string[] = [];
  let length = 0;
  for (const { fiche } of scored.slice(0, EXCERPT_MAX_FICHES)) {
    const body = [
      `### ${fiche.titre}`,
      text(fiche.essentiel),
      fiche.detail.length > 0 ? `Détail :\n${text(fiche.detail)}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    if (parts.length > 0 && length + body.length > EXCERPT_MAX_CHARS) break;
    parts.push(body.slice(0, EXCERPT_MAX_CHARS));
    length += body.length;
  }
  return parts.length > 0 ? parts.join("\n\n") : null;
}
