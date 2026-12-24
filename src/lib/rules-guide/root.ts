import type { RulesGuide } from "@/lib/validation/rules-guide";
import { blockTexts } from "@/lib/validation/rules-guide-values";
import { blockMismatch, ficheMismatch, type GuideContext } from "./context";

export function isRoot(jeu: RulesGuide["jeu"]) {
  return jeu.id === "root" && jeu.nom === "Root";
}

// Un rapprochement éditorial entre deux articles de la même édition.
// Au moindre changement de source, revenir à la recherche documentaire.
export function keepRuling(guide: RulesGuide, words: string[], context: GuideContext) {
  if (!isRoot(guide.jeu) || guide.jeu.editionConnue !== "La Loi de Root, version française du 3 août 2023"
    || !guide.sources.some(s => s.id === "loi-root" && s.titre === "La Loi de Root")) return;
  const vocabulary = /^(donjon|perchoirs?|canopee|construire|construction|batir|placer|poser|clairieres?|marquise|chat|jeton)$/;
  if (!words.every(w => vocabulary.test(w)) || !words.includes("donjon")
    || !words.some(w => /^perchoirs?$/.test(w))) return;

  const verb = words.findIndex(w => /^(construire|construction|batir|placer|poser)$/.test(w));
  const roost = words.findIndex(w => /^perchoirs?$/.test(w));
  const keep = words.indexOf("donjon");
  if (verb < 0 ? words.length !== 2 && !words.includes("canopee")
    : verb >= roost || roost >= keep) return;

  const evidence = [
    { id: "marquise-principe", section: "6. Marquise de Chat, 6.1-6.2", article: "6.2.2",
      text: "**Le Donjon** (6.2.2) : seule la Marquise peut placer des pièces dans la clairière où se trouve le jeton du Donjon ; des pièces peuvent s'y **déplacer**. Si le jeton du Donjon est retiré, il est retiré définitivement de la partie." },
    { id: "canopee-decret-et-crise", section: "7.5 Jour, 7.7 Crise", article: "7.5.2 IV",
      text: "**Construction** : placez 1 Perchoir dans une clairière que vous **contrôlez**, de la couleur de la carte et **sans Perchoir**." },
  ];
  for (const proof of evidence) {
    const fiche = guide.fiches.find(f => f.id === proof.id);
    if (!fiche || fiche.spoiler || ficheMismatch(guide, fiche, context).length
      || !fiche.refs.some(r => r.doc === "loi-root" && r.section === proof.section)
      || !fiche.detail.some(b => !blockMismatch(b, context).length && blockTexts(b).includes(proof.text))) return;
  }
  return evidence;
}
