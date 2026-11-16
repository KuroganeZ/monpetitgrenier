// Le brouillon d'aide de jeu — logique pure.
//
// Le bot lit les livrets d'un jeu (ou, à défaut, sa vidéo de règles) et
// propose une aide de jeu au format de l'éditeur. Ce fichier porte ses
// consignes, la lecture de sa réponse, et la fusion du brouillon avec ce
// qui est déjà saisi. L'appel au fournisseur vit dans server/rules-bot.ts.
//
// Deux garde-fous :
//   - rien n'est enregistré : le brouillon remplit le formulaire, et c'est
//     le propriétaire qui relit puis enregistre ;
//   - on ne remplit que ce qui est vide (mergeAidDraft) : une fiche déjà
//     écrite à la main n'est jamais écrasée.

import {
  hasScoringContent,
  playerAidSchema,
  type PlayerAid,
} from "@/lib/validation/player-aid";

/** Les fiches de l'éditeur, par identifiant (cf. `pages` du schéma). */
const CARD_IDS = [
  "fiche-expliquer",
  "fiche-mise-en-place",
  "fiche-tour",
  "fiche-actions",
  "fiche-lexique",
  "fiche-icones",
  "fiche-score",
  "fiche-questions",
] as const;

const ACTION_CATEGORIES = ["principale", "bonus", "gratuite", "reaction", "finDeTour"];

/** Les consignes du brouillon, identiques pour tous les jeux. */
export const AID_DRAFT_INSTRUCTION = `Tu rédiges l'aide de jeu d'un jeu de société : des fiches courtes qu'on consulte à la table, sur un téléphone, pendant la partie.

Ta seule source : les documents joints (livrets de règles en PDF, ou vidéo de règles). N'invente rien. Une information absente des documents ne figure pas dans l'aide : laisse le champ vide ou la liste vide.

Écris en français, même si la source est en anglais (garde entre parenthèses le terme original d'un mot-clé du jeu quand il aide à le retrouver sur le matériel). Phrases courtes, à l'infinitif ou à la deuxième personne. Pas de mise en forme Markdown.

Réponds UNIQUEMENT par un objet JSON, sans texte autour, de cette forme exacte :
{
  "pitch": "le jeu en une phrase",
  "objective": "le but du jeu, en une ou deux phrases",
  "explain": {
    "win": "comment on gagne : ce qui rapporte, qui l'emporte",
    "turn": "ce qu'on fait quand vient son tour, en deux ou trois phrases",
    "end": "ce qui déclenche la fin de la partie",
    "pitfalls": "les règles qu'on oublie la première fois"
  },
  "setup": [{ "title": "étape de mise en place", "detail": "précision", "perPlayerCount": "ce qui change selon le nombre de joueurs" }],
  "turnOrder": [{ "title": "phase ou étape du tour", "summary": "ce qu'on y fait, en une phrase", "detail": "précision" }],
  "actions": [{ "name": "nom de l'action", "category": "principale", "effect": "ce qu'elle fait", "cost": "son coût", "prereq": "sa condition", "limit": "sa limite (une fois par tour…)", "commonMistake": "l'erreur fréquente" }],
  "lexicon": [{ "term": "mot-clé du jeu", "definition": "ce qu'il veut dire", "example": "un exemple" }],
  "icons": [{ "glyph": "un emoji proche du symbole", "label": "nom du symbole", "meaning": "ce qu'il signifie", "category": "famille de symboles" }],
  "faq": [{ "q": "question qu'on se pose en cours de partie", "a": "la réponse du livret" }],
  "scoring": { "endConditions": ["condition de fin de partie"], "main": "comment on compte les points", "bonuses": ["bonus de fin de partie"], "tiebreak": "départage en cas d'égalité" },
  "pages": { "fiche-expliquer": 2, "fiche-mise-en-place": 3, "fiche-tour": 5, "fiche-actions": 6, "fiche-lexique": 10, "fiche-icones": 11, "fiche-score": 9, "fiche-questions": 12 }
}

Précisions :
- "category" d'une action vaut exactement l'un de : "principale", "bonus", "gratuite", "reaction", "finDeTour".
- Les champs "detail", "perPlayerCount", "cost", "prereq", "limit", "commonMistake", "example", "category" (d'un symbole) et "tiebreak" sont facultatifs : omets-les quand le livret n'en dit rien.
- "setup" : dans l'ordre du livret, 4 à 10 étapes. "turnOrder" : les phases d'un tour, dans l'ordre. "actions" : les actions qu'un joueur peut choisir, 12 au plus. "lexicon" et "icons" : les 12 plus utiles au plus. "faq" : 3 à 8 cas réellement traités par le livret (précisions, cas particuliers, exemples).
- "pages" : pour chaque fiche, le numéro de la page du PREMIER livret où retrouver l'essentiel (numéro de page du PDF, la première page valant 1). Omets une fiche dont tu n'es pas sûr, et omets "pages" en entier si la source est une vidéo.`;

/** Le texte qui accompagne les documents : le jeu et ses sources. */
export function buildAidDraftText(input: {
  gameName: string;
  sourceTitles: string[];
}): string {
  return [
    `Jeu : ${input.gameName}`,
    `Documents joints, dans l'ordre : ${input.sourceTitles
      .map((t, i) => `${i + 1}. ${t}`)
      .join(" ; ")}`,
    "Rédige l'aide de jeu de ce jeu, au format JSON demandé.",
  ].join("\n\n");
}

/** Retire les `null` (le modèle en met volontiers à la place d'omettre). */
function withoutNulls(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.filter((v) => v !== null).map(withoutNulls);
  }
  if (typeof value === "object" && value !== null) {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, v]) => v !== null)
        .map(([k, v]) => [k, withoutNulls(v)]),
    );
  }
  return value;
}

/**
 * Lit la réponse du bot : un objet JSON, parfois entouré d'un bloc de code
 * ou d'une phrase. null si on n'y trouve pas une aide de jeu valide.
 *
 * Tolère les petits écarts qui feraient rejeter toute l'aide pour un
 * détail : `null` au lieu d'un champ omis, catégorie d'action inconnue
 * (devient « principale »), numéro de page fantaisiste (ignoré).
 */
export function parseAidDraft(text: string): PlayerAid | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) return null;

  let raw: unknown;
  try {
    raw = JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
  const obj = withoutNulls(raw) as Record<string, unknown>;

  if (Array.isArray(obj.actions)) {
    obj.actions = obj.actions.map((a) =>
      typeof a === "object" &&
      a !== null &&
      !ACTION_CATEGORIES.includes((a as { category?: string }).category ?? "")
        ? { ...a, category: "principale" }
        : a,
    );
  }
  if (typeof obj.pages === "object" && obj.pages !== null) {
    obj.pages = Object.fromEntries(
      Object.entries(obj.pages).filter(
        ([id, n]) =>
          (CARD_IDS as readonly string[]).includes(id) &&
          Number.isInteger(n) &&
          (n as number) >= 1 &&
          (n as number) <= 2000,
      ),
    );
  } else {
    delete obj.pages;
  }

  const parsed = playerAidSchema.safeParse(obj);
  return parsed.success ? parsed.data : null;
}

const filled = (s: string | undefined) => Boolean(s?.trim());

/**
 * Pose le brouillon sur l'aide en cours, sans rien écraser : seuls les
 * champs et les listes vides sont remplis. `filled` compte ce qui a été
 * apporté (0 = le brouillon n'avait rien de neuf).
 */
export function mergeAidDraft(
  current: PlayerAid,
  draft: PlayerAid,
): { aid: PlayerAid; filled: number } {
  let count = 0;
  /** Le texte en place s'il existe, sinon celui du brouillon. */
  const text = (mine: string | undefined, theirs: string | undefined) => {
    if (filled(mine) || !filled(theirs)) return mine;
    count++;
    return theirs;
  };
  /** La liste en place si elle a des lignes, sinon celle du brouillon. */
  const list = <T,>(mine: T[], theirs: T[]) => {
    if (mine.length > 0 || theirs.length === 0) return mine;
    count++;
    return theirs;
  };

  const explain = {
    win: text(current.explain?.win, draft.explain?.win),
    turn: text(current.explain?.turn, draft.explain?.turn),
    end: text(current.explain?.end, draft.explain?.end),
    pitfalls: text(current.explain?.pitfalls, draft.explain?.pitfalls),
  };

  let scoring = current.scoring;
  if (!hasScoringContent(current.scoring) && hasScoringContent(draft.scoring)) {
    scoring = draft.scoring;
    count++;
  }

  const aid: PlayerAid = {
    ...current,
    pitch: text(current.pitch, draft.pitch),
    objective: text(current.objective, draft.objective),
    explain,
    setup: list(current.setup, draft.setup),
    turnOrder: list(current.turnOrder, draft.turnOrder),
    actions: list(current.actions, draft.actions),
    lexicon: list(current.lexicon, draft.lexicon),
    icons: list(current.icons, draft.icons),
    faq: list(current.faq, draft.faq),
    scoring,
    // Une page déjà saisie reste ; les autres viennent du brouillon.
    pages: { ...draft.pages, ...current.pages },
  };
  return { aid, filled: count };
}
