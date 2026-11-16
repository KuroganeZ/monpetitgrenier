// Liste de tags d'un jeu avec cap optionnel + bulle "+N" résiduelle.
//
// Pourquoi un composant dédié ?
//   Sur les vignettes (cards de la grille, picker, cards de soirée),
//   un jeu peut avoir 5-7 tags qui mangent toute la largeur. On cape
//   à 4 et on affiche "+N" pour le reste — le détail complet vit
//   dans le Dialog ou la page fiche.
//
// Algo de sélection (quand on cape) :
//   1. On groupe les tags par catégorie (TYPE/MECHANIC/STYLE/THEME)
//   2. À l'intérieur d'une catégorie, on trie par nom (déterministe,
//      indépendant de l'ordre Prisma)
//   3. On pioche 1 tag de chaque catégorie selon CATEGORY_ORDER (donne
//      la diversité visuelle d'entrée)
//   4. Si on n'a pas atteint max, on continue les tours pour remplir
//      avec les 2e/3e tags de chaque catégorie
//
// Exemple : 6 tags, max=4
//   { TYPE: [Familial], MECHANIC: [Worker, Stratégie], STYLE: [Bluff],
//     THEME: [Médiéval, Coopératif] }
//   Tour 1 : Familial, Stratégie, Bluff, Coopératif → 4 atteints
//   Reste : "+2" (Worker placement, Médiéval), visibles dans la fiche.
//
// Bulle "+N" : non-interactive au MVP (pas de tooltip). Pour voir le
// reste, on ouvre la fiche/le Dialog. Simple et sans biais mobile.

import type { GameTypeCategory } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { TagBadge } from "@/components/game/tag-badge";
import { CATEGORY_ORDER } from "@/lib/default-game-types";
import { cn } from "@/lib/utils";

type TagLike = {
  id: string;
  name: string;
  category: GameTypeCategory;
  emoji: string | null;
};

type Props = {
  tags: TagLike[];
  /**
   * Nombre max de tags à afficher. Au-delà, on tronque et on ajoute
   * une bulle "+N". Si non fourni, on affiche tout (comportement de
   * référence pour les fiches et dialogs détail).
   */
  max?: number;
  /** Taille des badges, transmis à TagBadge. */
  size?: "default" | "sm";
  /**
   * Sur une seule ligne, sans retour : pour une colonne de tableau, où
   * des tags empilés donneraient des lignes de hauteurs inégales.
   */
  nowrap?: boolean;
  className?: string;
};

/**
 * Sélectionne au plus `max` tags en privilégiant la diversité catégorielle.
 * Trie d'abord par catégorie (CATEGORY_ORDER) puis alphabétiquement à
 * l'intérieur, pioche 1 par catégorie en round-robin jusqu'à atteindre max.
 */
function selectDiverseTags(tags: TagLike[], max: number): TagLike[] {
  // Groupe par catégorie, tri alpha à l'intérieur. localeCompare("fr")
  // pour que les accents soient triés naturellement.
  const byCategory = new Map<GameTypeCategory, TagLike[]>();
  for (const tag of tags) {
    const list = byCategory.get(tag.category) ?? [];
    list.push(tag);
    byCategory.set(tag.category, list);
  }
  for (const list of byCategory.values()) {
    list.sort((a, b) => a.name.localeCompare(b.name, "fr"));
  }

  // Round-robin : tour 1 = 1 tag par catégorie dans CATEGORY_ORDER,
  // tour 2 = 2e tag par catégorie, etc. jusqu'à atteindre max.
  const picked: TagLike[] = [];
  let round = 0;
  while (picked.length < max) {
    let pickedThisRound = 0;
    for (const category of CATEGORY_ORDER) {
      if (picked.length >= max) break;
      const candidates = byCategory.get(category);
      if (candidates && candidates[round]) {
        picked.push(candidates[round]);
        pickedThisRound++;
      }
    }
    if (pickedThisRound === 0) break; // plus aucune catégorie n'a de tag à ce tour
    round++;
  }
  return picked;
}

export function TagList({ tags, max, size = "sm", nowrap = false, className }: Props) {
  if (tags.length === 0) return null;

  const shouldCap = max != null && tags.length > max;
  const displayed = shouldCap ? selectDiverseTags(tags, max) : tags;
  const hiddenCount = tags.length - displayed.length;

  return (
    <div
      className={cn(
        "flex items-center gap-1",
        nowrap ? "min-w-0 flex-nowrap" : "flex-wrap",
        className,
      )}
    >
      {/* Toujours le nom court : une liste de tags est un aperçu. */}
      {displayed.map((t) => (
        <TagBadge
          key={t.id}
          tag={t}
          size={size}
          short
          // Sur une ligne : un tag très long se coupe plutôt que de
          // pousser la colonne voisine.
          className={nowrap ? "min-w-0 shrink justify-start" : undefined}
        />
      ))}
      {hiddenCount > 0 ? (
        <Badge
          variant="secondary"
          aria-label={`${hiddenCount} tag${hiddenCount > 1 ? "s" : ""} supplémentaire${hiddenCount > 1 ? "s" : ""}`}
          className={cn(
            "shrink-0 font-normal text-muted-foreground",
            size === "sm" && "px-1.5 py-0 text-xs leading-4",
          )}
        >
          +{hiddenCount}
        </Badge>
      ) : null}
    </div>
  );
}
