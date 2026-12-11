// Le chemin de Griotte — logique pure.
//
// Tout vient du guide, sans rien y ajouter :
//   - un chapitre = une section de parcoursDecouverte ;
//   - les cartes = « L'essentiel » de chaque fiche du chapitre, découpé
//     automatiquement : un paragraphe, une liste à puces, un avertissement,
//     un exemple ou un tableau font une carte ; une liste numérotée ou des
//     étapes nommées, une carte par étape ;
//   - les questions = questionsComprehension qui citent une fiche du
//     chapitre (chacune n'apparaît qu'une fois : au premier chapitre qui la
//     concerne). Elles sont un bonus : un chapitre peut n'en avoir aucune.

import {
  guideQuestionSchema,
  type GuideBlock,
  type GuideQuestion,
  type RulesGuide,
} from "@/lib/validation/rules-guide";

const DEFAULT_MODULE = "base";

/** La fiche d'où vient une carte, et sa place dans le chapitre. */
export type CardFiche = { id: string; titre: string; position: number; count: number };

export type PathCard =
  | { kind: "texte"; fiche: CardFiche; lead: string; rest: string | null }
  | { kind: "liste"; fiche: CardFiche; items: string[] }
  | {
      kind: "etape";
      fiche: CardFiche;
      index: number;
      total: number;
      /** Nom de l'étape (« Aurore »), pour les étapes nommées. */
      label: string | null;
      text: string;
      /** L'étape d'avant, en rappel. */
      previous: string | null;
    }
  | { kind: "attention"; fiche: CardFiche; text: string }
  | { kind: "exemple"; fiche: CardFiche; fromRulebook: boolean; paragraphs: string[] }
  | { kind: "tableau"; fiche: CardFiche; head: string[]; rows: string[][] };

export type PathChapter = {
  /** Stable tant que l'ordre du parcours ne change pas : « c1 », « c2 »… */
  id: string;
  number: number;
  titre: string;
  /** Titre du module quand ce n'est pas le module principal du guide. */
  module: string | null;
  main: boolean;
  fiches: { id: string; titre: string; cards: number }[];
  cards: PathCard[];
  questions: GuideQuestion[];
  /** Durée estimée, en minutes (au moins 1). */
  minutes: number;
};

/** « 1. Comprendre la course » → « Comprendre la course ». */
export function chapterTitle(titre: string): string {
  return titre.replace(/^\s*\d+\s*[.)\-–—:]\s*/, "").trim() || titre;
}

/**
 * Un paragraphe en deux temps : la première phrase en grand, la suite en
 * plus petit. Une phrase courte reste entière.
 */
export function splitLead(text: string): { lead: string; rest: string | null } {
  const match = text.match(/^(.+?[.!?…])\s+(\S[\s\S]*)$/);
  if (!match || match[1].length < 40) return { lead: text, rest: null };
  return { lead: match[1], rest: match[2] };
}

/** Le libellé d'un encadré sans titre (même texte que la fiche). */
const ENCADRE_LABEL: Record<Extract<GuideBlock, { t: "encadre" }>["ton"], string> = {
  regle: "Règle clé",
  astuce: "Astuce",
  info: "À savoir",
  exception: "Exception",
};

/** Les cartes d'une liste de blocs (l'essentiel d'une fiche). */
export function blocksToCards(blocks: GuideBlock[], fiche: CardFiche): PathCard[] {
  const cards: PathCard[] = [];
  for (const b of blocks) {
    switch (b.t) {
      case "p":
        cards.push({ kind: "texte", fiche, ...splitLead(b.x) });
        break;
      case "ul":
        cards.push({ kind: "liste", fiche, items: b.x });
        break;
      case "ol":
        b.x.forEach((text, i) =>
          cards.push({
            kind: "etape",
            fiche,
            index: i + 1,
            total: b.x.length,
            label: null,
            text,
            previous: i > 0 ? b.x[i - 1] : null,
          }),
        );
        break;
      case "steps":
        b.x.forEach((step, i) =>
          cards.push({
            kind: "etape",
            fiche,
            index: i + 1,
            total: b.x.length,
            label: step.k,
            text: step.x,
            previous: i > 0 ? `${b.x[i - 1].k} : ${b.x[i - 1].x}` : null,
          }),
        );
        break;
      case "warn":
        cards.push({ kind: "attention", fiche, text: b.x });
        break;
      case "ex":
        cards.push({
          kind: "exemple",
          fiche,
          fromRulebook: b.o === "l",
          paragraphs: Array.isArray(b.x) ? b.x : [b.x],
        });
        break;
      case "table":
        cards.push({ kind: "tableau", fiche, head: b.head, rows: b.rows });
        break;
      // v2 : les symboles et l'arbre de décision se lisent en tableau, une
      // ligne par symbole ou par branche (« Si … » → « Alors … »).
      case "iconographie":
        cards.push({
          kind: "tableau",
          fiche,
          head: ["Symbole", "Nom", "Effet"],
          rows: b.items.map((i) => [i.symbole, i.nom, i.effet]),
        });
        break;
      case "arbre":
        cards.push({
          kind: "tableau",
          fiche,
          head: [b.racine, "Alors"],
          rows: b.branches.map((br) => [`Si ${br.condition}`, br.resultat]),
        });
        break;
      // v3 : l'intertitre n'est pas une carte à lui seul ; un encadré se lit
      // comme un texte (ou une liste), son titre en gras devant ; une suite,
      // comme des étapes ; chiffres et points, comme une liste.
      case "titre":
        break;
      case "encadre": {
        const label = b.titre ?? ENCADRE_LABEL[b.ton];
        if (Array.isArray(b.x)) cards.push({ kind: "liste", fiche, items: [`**${label}**`, ...b.x] });
        else cards.push({ kind: "texte", fiche, lead: `**${label}** : ${b.x}`, rest: null });
        break;
      }
      case "suite":
        b.x.forEach((text, i) =>
          cards.push({
            kind: "etape",
            fiche,
            index: i + 1,
            total: b.x.length,
            label: i === 0 ? (b.titre ?? null) : null,
            text,
            previous: i > 0 ? b.x[i - 1] : null,
          }),
        );
        break;
      case "chiffres":
        cards.push({ kind: "liste", fiche, items: b.x.map((c) => `**${c.valeur}** ${c.label}`) });
        break;
      case "points":
        cards.push({ kind: "liste", fiche, items: b.x.map((p) => p.x) });
        break;
    }
  }
  return cards;
}

/** Les questions valides du guide (les autres sont ignorées). */
export function guideQuestions(guide: RulesGuide): GuideQuestion[] {
  const raw = (guide as Record<string, unknown>).questionsComprehension;
  if (!Array.isArray(raw)) return [];
  const ficheIds = new Set(guide.fiches.map((f) => f.id));
  return raw.flatMap((item) => {
    const parsed = guideQuestionSchema.safeParse(item);
    if (!parsed.success) return [];
    // Une fiche citée qui n'existe pas : on l'oublie, la question reste.
    return [{ ...parsed.data, fiches: parsed.data.fiches.filter((id) => ficheIds.has(id)) }];
  });
}

/** Une section à apprendre : un titre et des fiches, dans l'ordre. */
export type PathSection = { id: string; titre: string; module?: string; fiches: string[] };

/**
 * Les chapitres de sections données : l'essentiel de leurs fiches en
 * cartes, et chaque question au premier chapitre qui cite une de ses
 * fiches. Le chemin de Griotte et la première partie (invité) en sortent.
 */
export function buildChapters(guide: RulesGuide, sections: PathSection[]): PathChapter[] {
  const fiches = new Map(guide.fiches.map((f) => [f.id, f]));
  // Le module du premier chapitre est le jeu de base de fait, même s'il ne
  // s'appelle pas « base » (cf. themes.ts).
  const mainModule = guide.parcoursDecouverte[0]?.module ?? DEFAULT_MODULE;
  const moduleTitle = (id: string) => guide.modules.find((m) => m.id === id)?.titre ?? null;
  const questions = guideQuestions(guide);
  const placed = new Set<number>();

  return sections.map((section, i) => {
    const ids = section.fiches.filter((id) => fiches.has(id));
    const cards: PathCard[] = [];
    const chapterFiches = ids.map((id, position) => {
      const f = fiches.get(id)!;
      const own = blocksToCards(f.essentiel, {
        id,
        titre: f.titre,
        position: position + 1,
        count: ids.length,
      });
      cards.push(...own);
      return { id, titre: f.titre, cards: own.length };
    });
    const chapterQuestions = questions.filter((q, qi) => {
      if (placed.has(qi) || !q.fiches.some((id) => ids.includes(id))) return false;
      placed.add(qi);
      return true;
    });
    const moduleId = section.module ?? DEFAULT_MODULE;
    return {
      id: section.id,
      number: i + 1,
      titre: chapterTitle(section.titre),
      module: moduleId === mainModule ? null : moduleTitle(moduleId),
      main: moduleId === mainModule,
      fiches: chapterFiches,
      cards,
      questions: chapterQuestions,
      // ~25 s par carte, ~30 s par question.
      minutes: Math.max(1, Math.round((cards.length * 25 + chapterQuestions.length * 30) / 60)),
    };
  });
}

/** Le chemin complet : les chapitres dans l'ordre du parcours. */
export function learningPath(guide: RulesGuide): PathChapter[] {
  return buildChapters(
    guide,
    guide.parcoursDecouverte.map((s, i) => ({
      id: `c${i + 1}`,
      titre: s.titre,
      module: s.module,
      fiches: s.fiches,
    })),
  );
}
