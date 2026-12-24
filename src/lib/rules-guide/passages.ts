import type { RulesGuide } from "@/lib/validation/rules-guide";
import { blockTexts } from "@/lib/validation/rules-guide-values";
import { blockMismatch, ficheMismatch, type GuideContext } from "./context";
import { fold, plainText } from "./inline";
import { isRoot } from "./root";

export type Passage = {
  id: string;
  text: string;
  detail: boolean;
  source?: string;
  article?: string;
};

const equivalents = [
  "gagne gagner gagnent victoire remporte vainqueur", "atteint atteignent atteindre arrivent arrive",
  "temps simultanement simultane egalite ensemble exaequo", "pv point points",
  "defenseur defends defend defendre defense defendant", "jouer joue utiliser utilise",
  "defausser defausse jette jeter perdre perd", "reprendre reprenez recuperer recupere garder garde gardent",
  "sacrifice sacrifier sacrifie", "construire construction batir construit",
  "placer poser place placez", "oiseau oiseaux", "embuscade embusquer",
];
const factions = [
  "alliance rebelle rebelles resistance", "culte lezard lezards", "canopee dynastie dynasties",
  "marquise chat chats", "compagnie loutres", "duche taupes", "corvides corbeaux",
];
const factionNames = new Set(factions.map(group => group.split(" ")[0]));
const weak = new Set("quand meme qui doit faut apres combien plusieurs deux si par ont sont se mes ma mon son leur cette fait faire ai suis pour alors au aussi quoi comme y a".split(" "));

function concepts(root: boolean) {
  const aliases = new Map<string,string>();
  if (root) {
    aliases.set("sympathisante", "sympathie");
    aliases.set("sympathisantes", "sympathie");
  }
  for (const group of root ? equivalents.concat(factions) : equivalents) {
    const words = group.split(" ");
    for (const word of words) aliases.set(word, words[0]);
  }
  return (word: string) => aliases.get(word) ?? (word.length > 4 ? word.replace(/s$/, "") : word);
}

// Une insertion, suppression, substitution ou inversion adjacente. Un terme
// déjà présent dans le guide n'est jamais corrigé, ni un nombre.
function near(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1 || a.length < 5 || /\d/.test(a)) return false;
  if (a.length > b.length) [a, b] = [b, a];
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length !== b.length) return a.slice(i) === b.slice(i + 1);
  return a.slice(i + 1) === b.slice(i + 1) ||
    (a[i] === b[i+1] && a[i+1] === b[i] && a.slice(i+2) === b.slice(i+2));
}

// Repères de lecture de la Loi FR du 3 août 2023. Un repère affine la
// référence d'un passage du guide, sans contenir ni question ni verdict.
const sections: Record<string, [RegExp, string][]> = {
  combat: [[/^Le défenseur peut jouer une carte Embuscade/, "4.3.1"]],
  "victoire-30-pv": [[/30 (PV|points)/, "3.1"]],
  "culte-jour-crepuscule": [[/^Sacrifice .*carte Oiseau/, "10.5.4"], [/^Reprendre les cartes révélées/, "10.6.1"]],
  "alliance-aurore": [[/^À l'Aurore.*clairière sympathisante.*placez-y la base/, "8.4.1"]],
  "alliance-principe": [[/^Jetons de Sympathie .*un seul/, "8.2.5"]],
};

export function rankPassages(guide: RulesGuide, words: string[], ctx: GuideContext) {
  const root = isRoot(guide.jeu);
  const knownEdition = root && guide.jeu.editionConnue === "La Loi de Root, version française du 3 août 2023";
  const normalize = concepts(root);
  const terms = (s: string) => (fold(s).match(/[\p{L}\p{N}]+/gu) ?? []).map(normalize);
  const titles = new Map(guide.fiches.map(f => [f.id, f.titre]));
  const vocabulary = new Set<string>();
  const entries = guide.fiches.flatMap(f => {
    if (ficheMismatch(guide, f, ctx).length) return [];
    const title = new Set(terms(f.titre));
    const passages = [f.essentiel, f.spoiler ? [] : f.detail].flatMap((blocks, level) =>
      blocks.flatMap(block => {
        if (blockMismatch(block, ctx).length || !["p","warn","ul","ol","points"].includes(block.t)) return [];
        return blockTexts(block).flatMap(raw => {
          const text = plainText(raw, id => titles.get(id));
          if (text.length < 24) return [];
          const ref = f.refs.length === 1 ? f.refs[0] : undefined;
          const doc = guide.sources.find(s => s.id === ref?.doc);
          const source = doc && ref && (!root || knownEdition) ? [doc.label || doc.titre, ref.section].filter(Boolean).join(" · ") : undefined;
          const article = knownEdition
            && doc?.id === "loi-root" && doc.titre === "La Loi de Root"
            ? sections[f.id]?.find(([test]) => test.test(text))?.[1] : undefined;
          const passage: Passage = { id: f.id, text, detail: level === 1, source, article };
          return [{ passage, tokens: new Set(terms(text)) }];
        });
      }));
    for (const token of title) vocabulary.add(token);
    for (const p of passages) for (const token of p.tokens) vocabulary.add(token);
    return [{ id: f.id, title, passages }];
  });

  const corrected = words.map(word => {
    const w = normalize(word);
    if (vocabulary.has(w) || w.length < 5) return word;
    const candidates = [...vocabulary].filter(token => near(w,token));
    return candidates.length === 1 ? candidates[0] : word;
  });
  const keys = [...new Set(corrected.filter(w => !weak.has(w)).map(normalize))];
  const frequency = new Map(keys.map(k => [k, entries.filter(f => f.title.has(k) || f.passages.some(p => p.tokens.has(k))).length]));
  const matches = new Map<string,{ score: number; passages: Passage[]; confident: boolean }>();
  for (const {id,title,passages} of entries) {
    const weight = (k: string) => (["jeton","carte","clairiere","joueur"].includes(k) ? .35 : 1) + Math.log((entries.length + 1) / (1 + (frequency.get(k) ?? 0)));
    const score = (tokens: Set<string>) => keys.reduce((sum,k) => sum + (tokens.has(k) ? weight(k) : 0),0);
    const sorted = passages.map(p => ({...p, score:score(p.tokens) * (p.passage.article ? 1.32 : 1)})).sort((a,b) => b.score-a.score);
    const best = sorted[0];
    if (!best?.score) continue;
    const covered = keys.filter(k => title.has(k) || sorted.some(p => p.tokens.has(k)));
    if (covered.length < Math.max(1,Math.ceil(keys.length * .45))) continue;
    const relevant = [best.passage];
    let complete = true;
    if (best.passage.article === "8.4.1") {
      const definition = entries.flatMap(e => e.passages).find(p => p.passage.article === "8.2.5");
      if (definition) relevant.unshift(definition.passage);
      else complete = false;
    }
    // Lorsqu'une action révèle une carte, son devenir peut figurer dans
    // une autre phase. Retrouver la reprise dans la même fiche.
    if (keys.some(k => ["defausser","reprendre"].includes(k)) && /révél/i.test(best.passage.text)) {
      const follow = sorted.filter(p => p !== best && p.tokens.has("reprendre") && /révél/i.test(p.passage.text))
        .sort((a,b) => Number(!!b.passage.article) - Number(!!a.passage.article))[0];
      if (follow) relevant.push(follow.passage);
      else complete = false;
    }
    const strong = keys.filter(k => best.tokens.has(k) && (frequency.get(k) ?? 0) < entries.length / 3);
    const faction = root && keys.some(k => factionNames.has(k) && title.has(k));
    matches.set(id, {
      score: best.score * 3 + score(title) * 2 + covered.length + (faction ? 5 : 0),
      passages: relevant,
      confident: complete && strong.length >= 2 && covered.length >= keys.length * .6 && relevant.every(p => p.source),
    });
  }
  return { matches, corrected };
}
