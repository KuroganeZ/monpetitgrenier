// Valeurs du guide des règles qui n'ont pas besoin de Zod : constantes,
// regex des liens et lectures simples d'un guide déjà validé.
//
// Séparées de rules-guide.ts pour que les composants du guide qui tournent
// dans le navigateur (recherche, thèmes, chemin) n'y embarquent pas Zod :
// importer une seule valeur d'un fichier de schémas emporte tout Zod avec
// elle. Les types, eux, ne pèsent rien (import type).

import type { GuideBlock, RulesGuide } from "./rules-guide";

/** Les grands thèmes de l'accueil, dans leur ordre d'affichage. */
export const GUIDE_GROUPS = [
  "bases",
  "mecaniques",
  "roles",
  "opposition",
  "extensions",
  "fin-aides",
] as const;
export type GuideGroup = (typeof GUIDE_GROUPS)[number];

/** Les blocs ajoutés par le format 3 (mise en forme). */
export const V3_BLOCK_TYPES = ["titre", "encadre", "suite", "chiffres", "points"] as const;

/** Regex des liens en ligne [[id]] ou [[id|libellé]]. */
export const INLINE_LINK_RE = /\[\[([a-z0-9-]+)(?:\|([^\]]+))?\]\]/g;

/** Tous les textes d'un bloc (pour la recherche et le contrôle des liens). */
export function blockTexts(block: GuideBlock): string[] {
  switch (block.t) {
    case "p":
    case "warn":
    case "titre":
      return [block.x];
    case "encadre":
      return [...(block.titre ? [block.titre] : []), ...(Array.isArray(block.x) ? block.x : [block.x])];
    case "suite":
      return [...(block.titre ? [block.titre] : []), ...block.x];
    case "chiffres":
      return block.x.flatMap((c) => [c.valeur, c.label]);
    case "points":
      return block.x.map((p) => p.x);
    case "ul":
    case "ol":
      return block.x;
    case "steps":
      return block.x.map((s) => s.x);
    case "ex":
      return Array.isArray(block.x) ? block.x : [block.x];
    case "table":
      return [...block.head, ...block.rows.flat()];
    case "iconographie":
      return block.items.flatMap((i) => [i.symbole, i.nom, i.effet]);
    case "arbre":
      return [block.racine, ...block.branches.flatMap((b) => [b.condition, b.resultat])];
  }
}

/** Sujets de couverture non complets (partiel ou absent). */
export function incompleteCoverage(guide: RulesGuide) {
  return guide.couverture.filter((c) => c.etat !== "couvert");
}
