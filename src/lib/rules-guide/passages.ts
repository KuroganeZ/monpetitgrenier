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
  scope?: string;
  condition?: boolean;
  references?: { doc: string; pages?: number[] }[];
};

const equivalents = [
  "gagne gagner gagnent victoire remporte vainqueur", "atteint atteignent atteindre arrivent arrive",
  "temps simultanement simultane egalite ensemble exaequo", "pv point points",
  "defenseur defends defend defendre defense defendant", "jouer joue utiliser utilise",
  "defausser defausse jette jeter perdre perd", "reprendre reprenez recuperer recupere garder garde gardent",
  "sacrifice sacrifier sacrifie", "construire construction batir construit",
  "deplacement deplacer deplace deplacez deplacements bouger mouvement mouvements",
  "controle controler controlez controles", "cout coutent coute couter", "rester reste restent",
  "taxer taxation taxe", "oeuf œuf oeufs œufs", "nid nids", "depuis depart", "limite limiter maximum maxi depasser", "5 cinq", "placer poser place placez", "oiseau oiseaux", "embuscade embusquer",
];
const factions = [
  "alliance rebelle rebelles resistance", "culte lezard lezards", "canopee dynastie dynasties",
  "marquise chat chats", "compagnie loutres", "duche taupes", "corvides corbeaux", "vagabond vagabonds", "gardiens", "cents",
];
const factionNames = new Set(factions.map(group => group.split(" ")[0]));
const weak = new Set("me te tu ne pas vers mon ton vos nos des aux depuis tous toutes tout quel quelle quels quelles devient dois font quand meme qui doit faut apres combien plusieurs si par ont sont se mes ma mon son leur cette fait faire ai suis pour alors au aussi quoi comme y a".split(" "));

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
  return (word: string) => {
    const singular = word.length > 4 ? word.replace(/s$/, "") : word;
    return aliases.get(word) ?? aliases.get(singular) ?? singular;
  };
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
    const category = guide.categories.find(c => c.id === f.cat);
    const guideModule = guide.modules.find(m => m.id === category?.module);
    const extension = guideModule && guideModule.id !== (guide.modules.find(m => m.id === "base") ?? guide.modules[0])?.id;
    const mode = guide.jeu.modesDisponibles?.find(m => m === category?.id);
    if (mode && ctx.mode && mode !== ctx.mode && !f.modes?.length) return [];
    const scope = category?.faction || mode ? category?.titre : extension ? guideModule.titre : undefined;
    // Plusieurs renvois sur une fiche ne prouvent pas quel paragraphe relève de quelle page.
    // Citer les sources au niveau de la fiche en regroupant les pages d'un même ouvrage.
    const docs = new Map<string, Set<number>>();
    for (const ref of f.refs) {
      if (!guide.sources.some(s => s.id === ref.doc) || (root && !knownEdition)) continue;
      const pages = docs.get(ref.doc) ?? new Set<number>();
      ref.pages?.forEach(page => pages.add(page));
      docs.set(ref.doc, pages);
    }
    const references = Array.from(docs, ([doc, pages]) => ({ doc, pages: [...pages] }));
    const citation = references.map(({ doc, pages }) => {
      const item = guide.sources.find(s => s.id === doc)!;
      return [item.label || item.titre, f.refs.length === 1 && f.refs[0].section,
        pages.length && "p. " + pages.join(", ")].filter(Boolean).join(" · ");
    }).join(" / ");
    const source = citation ? (f.refs.length > 1 ? "Sources de la fiche · " : "") + citation : undefined;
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
          const article = knownEdition
            && doc?.id === "loi-root" && doc.titre === "La Loi de Root"
            ? sections[f.id]?.find(([test]) => test.test(text))?.[1] : undefined;
          const passage: Passage = { id: f.id, text, detail: level === 1, source, references, article,
            scope: scope ?? (f.modes ?? block.modes)?.join(" / "), condition: block.t === "warn" };
          return [{ passage, tokens: new Set(terms(text)) }];
        });
      }));
    for (const token of title) vocabulary.add(token);
    for (const p of passages) for (const token of p.tokens) vocabulary.add(token);
    const specific = !!category?.faction;
    return [{ id: f.id, title, passages, specific, extension, mode }];
  });

  const corrected = words.map(word => {
    const w = normalize(word);
    if (weak.has(word) || vocabulary.has(w) || w.length < 5) return word;
    const candidates = [...new Set([...vocabulary, ...equivalents.flatMap(group => group.split(" "))].filter(token => near(w,token)).map(normalize))];
    return candidates.length === 1 ? candidates[0] : word;
  });
  const keys = [...new Set(corrected.filter(w => !weak.has(w)).map(normalize))];
  const frequency = new Map(keys.map(k => [k, entries.filter(f => f.title.has(k) || f.passages.some(p => p.tokens.has(k))).length]));
  const askedFaction = root && keys.some(k => factionNames.has(k));
  const hand = keys.includes("carte") && (keys.some(k => ["main","limite"].includes(k))
    || (keys.some(k => /^\d+$/.test(k)) && keys.some(k => ["defausser","reprendre"].includes(k))));
  const move = root && keys.includes("deplacement");
  const matches = new Map<string,{ score: number; passages: Passage[]; confident: boolean }>();
  for (const {id,title,passages,specific,extension,mode} of entries) {
    const weight = (k: string) => (["jeton","carte","clairiere","joueur"].includes(k) ? .35 : 1) + Math.log((entries.length + 1) / (1 + (frequency.get(k) ?? 0)));
    const score = (tokens: Set<string>) => keys.reduce((sum,k) => sum + (tokens.has(k) ? weight(k) : 0),0);
    // La quantité doit concerner la main, pas une pioche initiale ou une pile de partisans.
    const sorted = passages.map(p => {
      const limit = p.tokens.has("carte") && /défauss.{0,70}jusqu.à \d|limite.{0,15}\d+ cartes/i.test(p.passage.text);
      const handLimit = p.tokens.has("main") && p.tokens.has("carte") && title.has("limite");
      const relevance = hand ? (handLimit ? 16 : limit ? (/\d+ cartes/i.test(p.passage.text) ? 11 : 8) : -2) : 0;
      const movement = move && p.tokens.has("deplacement") && p.tokens.has("clairiere") ? (p.tokens.has("controle") ? 10 : 4) : 0;
      return { ...p, handLimit: handLimit || limit, score: score(p.tokens) * (p.passage.article ? 1.32 : 1) + relevance + movement + (p.passage.detail || !score(p.tokens) ? 0 : 1.5) };
    }).sort((a,b) => b.score-a.score);
    const best = sorted[0];
    if (!best || best.score <= 0) continue;
    const covered = keys.filter(k => title.has(k) || sorted.some(p => p.tokens.has(k)));
    if (hand && !best.handLimit && !best.tokens.has("main")) continue;
    if (!hand && covered.length < Math.max(1,Math.ceil(keys.length * .45))) continue;
    if (!covered.length || (!hand && !score(best.tokens))) continue;
    const relevant = [best.passage];
    let complete = true;
    if (move && title.has("deplacement") && !specific) {
      // Le trajet et sa condition de contrôle sont deux blocs distincts.
      const condition = passages.find(p => p.tokens.has("controle") && p.tokens.has("clairiere"));
      const path = passages.find(p => p.tokens.has("deplacement") && p.tokens.has("adjacente"));
      if (path && condition) relevant.splice(0, 1, path.passage, condition.passage);
      else complete = false;
    }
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
    // Une spécialisation ne suffit pas à prouver une règle commune.
    const scope = faction ? 18 : specific && !askedFaction ? -7 : extension && ctx.modules === null ? -8 : 0;
    const topic = move && title.has("deplacement") && !specific && !askedFaction;
    const direct = topic || faction || (keys.some(k => title.has(k)) && keys.some(k => best.tokens.has(k)));
    const supported = new Set(relevant.flatMap(p => terms(p.text)));
    // Les marqueurs de restriction doivent être justifiés dans le passage, pas ailleurs sur la fiche.
    const excerpt = relevant.map(p => fold(p.text)).join(" ");
    if (/peu importe|independamment|sans tenir compte/.test(excerpt)) supported.add("sans");
    if (/\b(?:1|au moins (?:un|une))\b/.test(excerpt)) supported.add("seul");
    if (/\bplusieurs\b/.test(excerpt)) supported.add("deux");
    const unexplained = keys.filter(k => !supported.has(k) && !title.has(k)
      && !["garder","reprendre","defausser","cohabiter","lapin","partie","emporte","meme"].includes(k));
    // Une fiche spécialisée ne devient pas une règle générale par correspondance lexicale.
    const scopeKnown = (!specific || faction) && (!askedFaction || faction)
      && (!mode || mode === ctx.mode || title.has(mode) && keys.includes(mode));
    const supportedQuery = keys.length >= 2 || topic;
    const confident = supportedQuery && complete && scopeKnown && !unexplained.length
      && (direct || strong.length >= 2) && covered.length >= keys.length * .6
      && relevant.every(p => p.source && p.references?.length);
    matches.set(id, {
      score: best.score * 3 + score(title) * 3.5 + covered.length + scope + (topic ? 18 : 0),
      passages: relevant,
      confident,
    });
  }
  return { matches, corrected };
}
