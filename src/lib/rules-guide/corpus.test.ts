import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { rulesGuideImportSchema } from "@/lib/validation/rules-guide";
import { searchGuide } from "./search";
import { NO_CONTEXT } from "./context";

// Question, fiche attendue, éléments de preuve, document, page, contexte.
// Une preuve vide exige une réserve, même si une fiche voisine est utile.
const corpus: Record<string, [string, string, string[], string, number, string?][]> = {
  Root: [
    ["Puis-je me déplacer vers une clairière que je ne contrôle pas ?", "deplacement", ["adjacente", "départ", "arrivée"], "loi-root", 4],
    ["Combien de cartes maximum à la fin de mon tour ?", "", [], "", 0],
    ["gagnier partie", "victoire-30-pv", ["30 points", "immédiatement"], "loi-root", 3],
    ["Une carte l’emporte-t-elle sur la Loi ?", "regles-dor", ["carte", "emporte sur la Loi"], "loi-root", 2],
    ["Le Vagabond peut-il bouger sans contrôler la clairière ?", "vagabond-principe", ["Agile", "peu importe"], "loi-root", 8],
    ["La Canopée défausse jusqu’à combien de cartes ?", "canopee-aurore-crepuscule", ["défausse", "5 cartes"], "loi-root", 6],
    ["Puis-je déplacer mes guerriers en montgolfière ?", "", [], "", 0],
    ["Combien de points pour une victoire diplomatique ?", "", [], "", 0],
  ],
  Arcs: [
    ["Combien de planètes dans un secteur ?", "plateau", ["3 planètes"], "livret-base", 6, "base"],
    ["Contrôle d’un système à égalité de vaisseaux intacts ?", "plateau", ["égalité", "personne"], "livret-base", 7, "base"],
    ["Copier la couleur du Meneur, carte face cachée ?", "suivre", ["Copier", "face cachée", "1 action"], "livret-base", 10],
    ["Cataputle depuis un spatioport Loyal", "mouvement", ["spatioport", "arrêtez"], "livret-base", 13],
    ["Un Régent peut-il taxer un Régent rival avec un Impérial ?", "treve", ["taxer", "Impérial"], "livret-campagne", 11, "campagne"],
    ["L’Empire contrôle-t-il un système avec un seul Impérial intact ?", "empire", ["1 Impérial intact", "contrôle"], "livret-campagne", 10, "campagne"],
    ["En base, comment taxer un Régent rival sous la trêve impériale ?", "", [], "", 0, "base"],
    ["Combien de carburant pour sauter dans une galaxie parallèle ?", "", [], "", 0],
  ],
  Wyrmspan: [
    ["Combien de cartes en main après mon tour ?", "limites", ["neuf cartes", "ensemble"], "regles-fr", 11],
    ["Puis-je passer s’il me reste des pièces ?", "passer", ["passer", "reste des pièces"], "regles-fr", 4],
    ["Que devient un œuf si tous mes nids sont occupés ?", "oeufs", ["nids sont occupés", "perdu"], "regles-fr", 8],
    ["Payer un oeuf depuis n’importe quel nid ?", "oeufs", ["n'importe quel", "sauf"], "regles-fr", 8],
    ["Coût des dragonnnets en lait", "dragonnets", ["trois laits", "œuf"], "regles-fr", 9],
    ["Mode Ravel, combien de pièces entre les manches ?", "ravel", ["deux pièces", "manches"], "automa-en", 6, "solo"],
    ["En compétition, faut-il appliquer le mode Ravel ?", "", [], "", 0, "competitif"],
    ["Combien de pièces pour vendre une caverne à un autre joueur ?", "", [], "", 0],
  ],
};

const dir = process.env.MPG_CORPUS;
test.skipIf(!dir)("corpus sur les trois exports intacts", () => {
  const rows = [];
  for (const [game, questions] of Object.entries(corpus)) {
    const guide = rulesGuideImportSchema.parse(JSON.parse(readFileSync(join(dir!, game + ".json"), "utf8")));
    for (const [q, id, proof, doc, page, scope] of questions) {
      const ctx = { ...NO_CONTEXT };
      if (scope === "base") ctx.modules = [];
      if (scope === "campagne") ctx.modules = ["campagne"];
      if (scope === "competitif" || scope === "solo") ctx.mode = scope;
      const t = performance.now();
      const first = searchGuide(guide, q, ctx)[0];
      const ms = performance.now() - t;
      const passages = first?.passages ?? [];
      const text = passages.map(p => p.text).join(" ");
      const found = first?.entry.id;
      const correct = found === id && proof.every(s => text.toLowerCase().includes(s.toLowerCase()));
      const cited = passages.length > 0 && passages.every(p => p.source && p.references?.some(r => r.doc === doc && r.pages?.includes(page)));
      const asserted = !!(first?.confident || first?.ruling);
      rows.push({ game, q, id, doc, page, found, text, correct, cited, asserted, ms, sources: passages.map(p => p.source) });
      if (id) {
        expect.soft(correct, q).toBe(true);
        expect.soft(asserted, q).toBe(true);
        expect.soft(cited, q).toBe(true);
      } else expect.soft(asserted, q).toBe(false);
    }
  }
  if (process.env.MPG_REPORT) writeFileSync(process.env.MPG_REPORT, JSON.stringify(rows));
});
