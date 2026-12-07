// Le sommaire d'un guide des règles en tuiles — logique pure.
//
// Chaque catégorie devient une tuile (un thème) ou une carte de faction,
// avec une couleur et une icône. Le JSON peut les donner (couleur, icone,
// faction) ; sinon l'app les choisit : l'icône d'après les mots du titre,
// la couleur dans une palette, à tour de rôle. Les guides déjà importés
// s'affichent donc sans rien changer.

import type { GuideIcon, RulesGuide } from "@/lib/validation/rules-guide";
import {
  GUIDE_GROUPS,
  INLINE_LINK_RE,
  blockTexts,
  type GuideGroup,
} from "@/lib/validation/rules-guide-values";
import { profileCount } from "./profils";
import { fold } from "./search";

const DEFAULT_MODULE = "base";

export type TileColor = { bg: string; fg: string };

export type GuideTile = {
  id: string;
  titre: string;
  description: string | null;
  icon: GuideIcon;
  color: TileColor;
  fiches: number;
  /** Nombre de profils (catégorie de profils), sinon null. */
  profils: number | null;
  /** Grand thème de la catégorie (jamais sur une faction). */
  groupe: GuideGroup | null;
  /** Titre du module quand ce n'est pas le jeu de base (« Rivière »). */
  module: string | null;
};

/** Les tuiles de thème : les couleurs de l'app, contrastées. */
const THEME_PALETTE: TileColor[] = [
  { bg: "#2a211b", fg: "#fbf6ec" },
  { bg: "#f3cd73", fg: "#2a211b" },
  { bg: "#b8402f", fg: "#fffdf8" },
  { bg: "#267a75", fg: "#fffdf8" },
  // Pas le bleu du thème sombre (#264865) : la tuile s'y fondrait.
  { bg: "#a0624a", fg: "#fffdf8" },
  { bg: "#efe5d3", fg: "#2a211b" },
];

/**
 * Les grands thèmes : libellé et couleur de tuile. La couleur du groupe
 * l'emporte sur `couleur`, pour que la légende dise toujours vrai.
 */
export const GROUP_INFO: Record<GuideGroup, { label: string; bg: string }> = {
  bases: { label: "Bases de la partie", bg: "#2a211b" },
  mecaniques: { label: "Mécaniques et règles", bg: "#267a75" },
  roles: { label: "Rôles", bg: "#b8402f" },
  opposition: { label: "Opposition et défis", bg: "#a0624a" },
  extensions: { label: "Extensions, options et modes", bg: "#f3cd73" },
  "fin-aides": { label: "Fin, aides et conseils", bg: "#efe5d3" },
};

/** Les factions : des teintes bien distinctes (liseré de couleur). */
const FACTION_PALETTE = [
  "#d9772b",
  "#3a6ea5",
  "#4f8a3b",
  "#7a7068",
  "#c9a227",
  "#267a75",
  "#a0624a",
  "#6b4c8a",
  "#b8402f",
  "#5b7d8c",
];

/** Texte foncé sur fond clair, clair sur fond foncé (luminance WCAG). */
export function readableOn(hex: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // Point de bascule où les deux textes contrastent autant.
  return luminance > 0.179 ? "#2a211b" : "#fffdf8";
}

// Mots du titre (ou de l'id) → icône. L'ordre compte : le premier gagne.
const ICON_RULES: [RegExp, GuideIcon][] = [
  [/mise.en.place|prepar|installation|setup/, "mise-en-place"],
  [/combat|bataille|attaqu|guerre/, "combat"],
  [/\bbut\b|victoire|gagner|comprendre|objectif/, "but"],
  [/deroulement|\btours?\b|phase|manche/, "tour"],
  [/\bactions?\b/, "actions"],
  [/\bcartes?\b|\bmain\b|pioche/, "cartes"],
  [/plateau|terrain|clairiere|territoire/, "plateau"],
  [/ressource|economie|argent|marche/, "ressources"],
  // « des » seul est trop souvent l'article : seulement « lancer », « jet ».
  [/lancer|\bjets?\b/, "des"],
  [/score|\bpoints?\b|decompte/, "score"],
  [/\bfin\b/, "fin"],
  [/variante|\bmodes?\b|option|extension/, "variante"],
];

function guessIcon(id: string, titre: string, faction: boolean): GuideIcon {
  if (faction) return "faction";
  const text = fold(`${titre} ${id.replace(/-/g, " ")}`);
  return ICON_RULES.find(([re]) => re.test(text))?.[1] ?? "regles";
}

/**
 * Les tuiles du sommaire : les thèmes, puis les factions, dans l'ordre du
 * fichier. Les catégories vides sont omises.
 */
export function guideTiles(guide: RulesGuide): { themes: GuideTile[]; factions: GuideTile[] } {
  const moduleTitle = (id: string | undefined) => {
    const key = id ?? DEFAULT_MODULE;
    if (key === DEFAULT_MODULE) return null;
    return guide.modules.find((m) => m.id === key)?.titre ?? null;
  };
  // Le module du premier thème est le « jeu de base » de fait, même s'il
  // ne s'appelle pas "base" : pas d'étiquette dessus.
  const mainModule = guide.categories[0]?.module ?? DEFAULT_MODULE;

  const themes: GuideTile[] = [];
  const factions: GuideTile[] = [];
  for (const cat of guide.categories) {
    const count = guide.fiches.filter((f) => f.cat === cat.id).length;
    if (count === 0) continue;
    const isFaction = cat.faction === true;
    const list = isFaction ? factions : themes;
    const groupe = !isFaction && cat.groupe ? cat.groupe : null;
    const color: TileColor = groupe
      ? { bg: GROUP_INFO[groupe].bg, fg: readableOn(GROUP_INFO[groupe].bg) }
      : cat.couleur
      ? { bg: cat.couleur, fg: readableOn(cat.couleur) }
      : isFaction
        ? (() => {
            const bg = FACTION_PALETTE[factions.length % FACTION_PALETTE.length];
            return { bg, fg: readableOn(bg) };
          })()
        : THEME_PALETTE[themes.length % THEME_PALETTE.length];
    list.push({
      id: cat.id,
      titre: cat.titre,
      description: cat.description?.trim() || null,
      icon: cat.icone ?? guessIcon(cat.id, cat.titre, isFaction),
      color,
      fiches: count,
      profils: profileCount(guide, cat.id),
      groupe,
      module: (cat.module ?? DEFAULT_MODULE) === mainModule ? null : moduleTitle(cat.module),
    });
  }
  return { themes, factions };
}

/**
 * La tuile d'une catégorie (couleur et icône), pour habiller ses fiches
 * aux couleurs du sommaire. null si la catégorie n'existe pas.
 */
export function categoryTile(guide: RulesGuide, catId: string): GuideTile | null {
  const { themes, factions } = guideTiles(guide);
  return [...themes, ...factions].find((t) => t.id === catId) ?? null;
}

export type ThemeSection = {
  /** null : les catégories sans groupe d'un guide qui en utilise. */
  groupe: GuideGroup | null;
  label: string;
  tiles: GuideTile[];
};

/**
 * Les thèmes en sections, une par grand thème présent, dans l'ordre de
 * GUIDE_GROUPS ; les catégories sans groupe à la fin (« Autres règles »).
 * null si aucune catégorie n'a de groupe : l'accueil reste une grille.
 */
export function themeSections(themes: GuideTile[]): ThemeSection[] | null {
  if (!themes.some((t) => t.groupe)) return null;
  const sections: ThemeSection[] = GUIDE_GROUPS.map((g) => ({
    groupe: g,
    label: GROUP_INFO[g].label,
    tiles: themes.filter((t) => t.groupe === g),
  }));
  sections.push({ groupe: null, label: "Autres règles", tiles: themes.filter((t) => !t.groupe) });
  return sections.filter((s) => s.tiles.length > 0);
}

/**
 * Les règles clés : les fiches vers lesquelles les autres renvoient le
 * plus (« Voir aussi », liens [[id]] dans le texte, boucle de jeu). Au
 * moins deux renvois ; à égalité, l'ordre du fichier.
 */
export function keyFiches(guide: RulesGuide, max = 4): { id: string; titre: string }[] {
  const count = new Map<string, number>();
  const add = (id: string, from: string | null) => {
    if (id === from) return;
    count.set(id, (count.get(id) ?? 0) + 1);
  };
  for (const f of guide.fiches) {
    const cited = new Set(f.liens);
    for (const b of [...f.essentiel, ...f.detail]) {
      for (const t of blockTexts(b)) for (const m of t.matchAll(INLINE_LINK_RE)) cited.add(m[1]);
    }
    cited.forEach((id) => add(id, f.id));
  }
  for (const b of guide.boucle) b.fiches.forEach((id) => add(id, null));

  return guide.fiches
    .map((f, order) => ({ id: f.id, titre: f.titre, n: count.get(f.id) ?? 0, order }))
    .filter((f) => f.n >= 2)
    .sort((a, b) => b.n - a.n || a.order - b.order)
    .slice(0, max)
    .map(({ id, titre }) => ({ id, titre }));
}
