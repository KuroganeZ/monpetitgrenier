// Export d'une aide de jeu : le fichier JSON qu'on réimporte ensuite.
//
// Chaque liste vide reçoit une ligne vierge, et chaque champ facultatif
// est présent : le fichier sert de modèle à remplir (à la main, ou par un
// assistant à partir des règles). Les lignes laissées vides sont ignorées
// à l'import, comme dans l'éditeur.

import type { PlayerAid } from "@/lib/validation/player-aid";

const blank = <T>(items: T[], empty: T): T[] =>
  items.length > 0 ? items : [empty];

export function aidToTemplate(aid: PlayerAid | null) {
  return {
    pitch: aid?.pitch ?? "",
    objective: aid?.objective ?? "",
    explain: {
      win: aid?.explain?.win ?? "",
      turn: aid?.explain?.turn ?? "",
      end: aid?.explain?.end ?? "",
      pitfalls: aid?.explain?.pitfalls ?? "",
    },
    setup: blank(
      (aid?.setup ?? []).map((s) => ({
        title: s.title,
        detail: s.detail ?? "",
        perPlayerCount: s.perPlayerCount ?? "",
      })),
      { title: "", detail: "", perPlayerCount: "" },
    ),
    turnOrder: blank(
      (aid?.turnOrder ?? []).map((t) => ({
        title: t.title,
        summary: t.summary,
        detail: t.detail ?? "",
      })),
      { title: "", summary: "", detail: "" },
    ),
    actions: blank(
      (aid?.actions ?? []).map((a) => ({
        name: a.name,
        category: a.category,
        effect: a.effect,
        cost: a.cost ?? "",
        prereq: a.prereq ?? "",
        limit: a.limit ?? "",
        commonMistake: a.commonMistake ?? "",
      })),
      {
        name: "",
        category: "principale" as const,
        effect: "",
        cost: "",
        prereq: "",
        limit: "",
        commonMistake: "",
      },
    ),
    icons: blank(
      (aid?.icons ?? []).map((i) => ({
        glyph: i.glyph,
        label: i.label,
        meaning: i.meaning,
        category: i.category ?? "",
      })),
      { glyph: "", label: "", meaning: "", category: "" },
    ),
    scoring: {
      endConditions: blank(aid?.scoring?.endConditions ?? [], ""),
      main: aid?.scoring?.main ?? "",
      bonuses: blank(aid?.scoring?.bonuses ?? [], ""),
      tiebreak: aid?.scoring?.tiebreak ?? "",
    },
    lexicon: blank(
      (aid?.lexicon ?? []).map((l) => ({
        term: l.term,
        definition: l.definition,
        example: l.example ?? "",
      })),
      { term: "", definition: "", example: "" },
    ),
    faq: blank(
      (aid?.faq ?? []).map((f) => ({ q: f.q, a: f.a })),
      { q: "", a: "" },
    ),
    tableNotes: blank(aid?.tableNotes ?? [], ""),
    ...(aid?.pages ? { pages: aid.pages } : {}),
  };
}

/** « Les Aventuriers du Rail » → « aide-les-aventuriers-du-rail.json ». */
export function templateFileName(gameName: string): string {
  const slug = gameName
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `aide-${slug || "jeu"}.json`;
}
