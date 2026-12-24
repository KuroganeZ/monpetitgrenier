// Recherche dans un guide des règles — logique pure, exécutée côté serveur
// (page ?q=…). Portée du prototype HTML :
//   - insensible à la casse et aux accents ;
//   - tolère le pluriel simple (-s / -x) ;
//   - correspondance stricte, complétée par les passages proches pour les questions ;
//   - poids : titre 10 > accroche et origine 4 > essentiel 3 > détail 1 ;
//   - signale les résultats trouvés seulement dans le détail, pour que la
//     fiche s'ouvre détail déplié.
//
// Un guide fait quelques centaines de Ko : on reconstruit l'index à chaque
// recherche, sans cache. Simple et suffisant.

import type { GuideBlock, RulesGuide } from "@/lib/validation/rules-guide";
import { blockTexts } from "@/lib/validation/rules-guide-values";
import { ficheMismatch, NO_CONTEXT, type GuideContext } from "./context";
import { rankPassages, type Passage } from "./passages";
import { keepRuling } from "./root";
import { fold, plainText } from "./inline";

export type SearchEntry = {
  kind: "fiche" | "lexique";
  /** id de fiche (kind fiche) ou index dans le lexique (kind lexique). */
  id: string;
  title: string;
  summary: string;
  /** La boîte d'où vient la fiche (« Prophecy of Kings »), ou "". */
  origin: string;
  essential: string;
  detail: string;
  /** Fiche de scénario ou de campagne : son détail n'apparaît pas en extrait. */
  spoiler: boolean;
};

export type SnippetPart = { text: string; hit: boolean };

export type SearchResult = {
  entry: SearchEntry;
  score: number;
  detailOnly: boolean;
  snippet: SnippetPart[];
  passages?: Passage[];
  ruling?: ReturnType<typeof keepRuling>;
  confident?: boolean;
};

export { fold } from "./inline";

function variants(token: string): string[] {
  const synonyms: Record<string, string[]> = {
    batir: ["construire", "construction"], construire: ["batir", "construction"],
    poser: ["placer", "placez"], deplacer: ["deplacement", "deplacez"],
    gagner: ["victoire"], attaquer: ["combat"],
  };
  if (Object.hasOwn(synonyms, token)) return [token, ...synonyms[token]];
  return token.length > 3 && /[sx]$/.test(token) ? [token, token.slice(0, -1)] : [token];
}

function has(haystack: string, token: string): boolean {
  return variants(token).some((v) => haystack.includes(v));
}

export function buildIndex(guide: RulesGuide): SearchEntry[] {
  const titles = new Map(guide.fiches.map((f) => [f.id, f.titre]));
  const titleOf = (id: string) => titles.get(id);
  const text = (blocks: GuideBlock[]) =>
    blocks.flatMap(blockTexts).map((t) => plainText(t, titleOf)).join(" ");

  return [
    ...guide.fiches.map((f) => ({
      kind: "fiche" as const,
      id: f.id,
      title: f.titre,
      summary: f.accroche ?? "",
      origin: f.origine ?? "",
      essential: text(f.essentiel),
      detail: text(f.detail),
      spoiler: f.spoiler,
    })),
    ...guide.lexique.map((l, i) => ({
      kind: "lexique" as const,
      id: String(i),
      title: l.terme,
      summary: plainText(l.def, titleOf),
      origin: "",
      essential: "",
      detail: "",
      spoiler: false,
    })),
  ];
}

/** Extrait autour de la première occurrence, occurrences marquées. */
function snippet(entry: SearchEntry, tokens: string[]): SnippetPart[] {
  // Le détail d'une fiche « spoiler » sert à la trouver, jamais d'extrait.
  const raw = (entry.spoiler ? entry.essential : `${entry.essential} ${entry.detail}`).trim();
  // fold() peut changer la longueur (ligatures rares) : on travaille sur le
  // texte replié en position et on recoupe le brut aux mêmes index, ce qui
  // reste juste pour le français courant (accents = 1 caractère).
  const folded = fold(raw);
  if (folded.length !== raw.length) return [{ text: entry.summary, hit: false }];

  let pos = -1;
  for (const t of tokens) {
    for (const v of variants(t)) {
      const p = folded.indexOf(v);
      if (p >= 0 && (pos < 0 || p < pos)) pos = p;
    }
  }
  if (pos < 0) return [{ text: entry.summary, hit: false }];

  const a = Math.max(0, pos - 60);
  const b = Math.min(raw.length, pos + 120);
  const seg = raw.slice(a, b);
  const fseg = folded.slice(a, b);

  const marks: [number, number][] = [];
  for (const t of tokens) {
    for (const v of variants(t)) {
      let k = 0;
      let p: number;
      while ((p = fseg.indexOf(v, k)) >= 0) {
        marks.push([p, p + v.length]);
        k = p + v.length;
      }
    }
  }
  marks.sort((x, y) => x[0] - y[0]);

  const parts: SnippetPart[] = [];
  let cur = 0;
  for (const [s, e] of marks) {
    if (s < cur) continue;
    if (s > cur) parts.push({ text: seg.slice(cur, s), hit: false });
    parts.push({ text: seg.slice(s, e), hit: true });
    cur = e;
  }
  if (cur < seg.length) parts.push({ text: seg.slice(cur), hit: false });
  if (a > 0) parts.unshift({ text: "… ", hit: false });
  if (b < raw.length) parts.push({ text: " …", hit: false });
  return parts;
}

export function queryWords(query: string) {
  const words = fold(query).match(/[\p{L}\p{N}]+/gu) ?? [];
  const terms = words.filter(w => !/^(est|ce|que|qu|le|la|les|un|une|des|du|de|d|l|dans|sur|au|aux|en|a|avec|je|on|il|elle|peut|peux|puis|comment|nous|pouvons|t|y)$/.test(w));
  return terms.length ? terms : words;
}

export function searchGuide(guide: RulesGuide, query: string, context: GuideContext = NO_CONTEXT): SearchResult[] {
  const tokens = queryWords(query);
  if (tokens.length === 0) return [];
  const { matches, corrected } = rankPassages(guide, tokens, context);
  const proof = keepRuling(guide, corrected, context);

  const results: SearchResult[] = [];
  for (const entry of buildIndex(guide)) {
    const title = fold(entry.title);
    const summary = fold(entry.summary);
    const origin = fold(entry.origin);
    const essential = fold(entry.essential);
    const detail = fold(entry.detail);

    let score = 0;
    let all = true;
    let detailOnly = true;
    for (const t of tokens) {
      let s = 0;
      if (has(title, t)) s += 10;
      if (has(summary, t)) s += 4;
      if (has(origin, t)) s += 4;
      if (has(essential, t)) s += 3;
      if (has(detail, t)) s += 1;
      if (s === 0) all = false;
      if (s > 1) detailOnly = false;
      score += s;
    }
    const source = entry.kind === "fiche" ? proof?.find(p => p.id === entry.id) : undefined;
    // Les deux articles suivent le même ordre que les liens de la réponse.
    if (proof && source) {
      results.push({ entry, ruling: proof, score: 1000 - proof.indexOf(source), detailOnly: true,
        snippet: [{ text: plainText(source.text), hit: false }] });
      continue;
    }
    const hit = entry.kind === "fiche" ? matches.get(entry.id) : undefined;
    if (!proof && hit && (tokens.length >= 3 || (guide.jeu.id === "root" && hit.confident) || (!all && (hit.confident || corrected.join() !== tokens.join())))) {
      const first = hit.passages.find(p => p.id === entry.id) ?? hit.passages[0];
      results.push({ entry, score: hit.score, detailOnly: first.detail,
        passages: hit.passages, confident: hit.confident,
        snippet: [{ text: first.text, hit: false }] });
      continue;
    }
    if (!all) continue;
    results.push({
      entry,
      score: score + (entry.kind === "fiche" ? 0.5 : 0),
      detailOnly,
      snippet: snippet(entry, tokens),
    });
  }
  const outside = new Set(guide.fiches.filter(f => ficheMismatch(guide, f, context).length).map(f => f.id));
  const rank = (r: SearchResult) => Number(r.entry.kind === "fiche" && outside.has(r.entry.id));
  return results.sort((a, b) => rank(a) - rank(b) || b.score - a.score);
}
