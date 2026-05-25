// Accès serveur aux types/tags de jeux. Seul module autorisé à toucher
// Prisma pour GameType.
//
// Les tags sont classés par catégorie (TYPE / MECHANIC / STYLE / THEME).
// L'unicité en DB est composite (name + category) — un même mot peut
// donc exister dans 2 catégories différentes (sens distinct).

import "server-only";
import { GameTypeCategory } from "@prisma/client";
import { db } from "@/lib/db";
import { DEFAULT_GAME_TYPES } from "@/lib/default-game-types";

export type GameTypeWithCount = {
  id: string;
  name: string;
  category: GameTypeCategory;
  emoji: string | null;
  gameCount: number;
};

/**
 * Liste tous les tags, triés par catégorie puis par nom.
 * Inclut le nombre de jeux qui utilisent chaque tag.
 */
export async function listGameTypes(): Promise<GameTypeWithCount[]> {
  const rows = await db.gameType.findMany({
    orderBy: [{ category: "asc" }, { name: "asc" }],
    include: { _count: { select: { games: true } } },
  });
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    category: r.category,
    emoji: r.emoji,
    gameCount: r._count.games,
  }));
}

/**
 * Variante "groupée" pour les UI qui affichent les 4 catégories
 * séparément (settings, GameForm). Toutes les catégories sont
 * présentes même si vides (tableau []).
 */
export async function listGameTypesGrouped(): Promise<
  Record<GameTypeCategory, GameTypeWithCount[]>
> {
  const all = await listGameTypes();
  const grouped: Record<GameTypeCategory, GameTypeWithCount[]> = {
    TYPE: [],
    MECHANIC: [],
    STYLE: [],
    THEME: [],
  };
  for (const t of all) grouped[t.category].push(t);
  return grouped;
}

export async function getGameTypeByNameAndCategory(
  name: string,
  category: GameTypeCategory,
) {
  return db.gameType.findUnique({
    where: { name_category: { name, category } },
  });
}

export async function createGameType(input: {
  name: string;
  category: GameTypeCategory;
  emoji?: string | null;
}): Promise<{ id: string }> {
  const created = await db.gameType.create({
    data: {
      name: input.name,
      category: input.category,
      emoji: input.emoji ?? null,
    },
    select: { id: true },
  });
  return created;
}

export async function updateGameType(
  id: string,
  input: {
    name: string;
    category: GameTypeCategory;
    emoji?: string | null;
  },
): Promise<void> {
  await db.gameType.update({
    where: { id },
    data: {
      name: input.name,
      category: input.category,
      emoji: input.emoji ?? null,
    },
  });
}

/**
 * Supprime un tag. La relation many-to-many est nettoyée
 * automatiquement (les Game qui référençaient ce tag le perdent).
 */
export async function deleteGameType(id: string): Promise<void> {
  await db.gameType.delete({ where: { id } });
}

/**
 * Recharge la liste des tags par défaut.
 *
 * ⚠️ Destructif : supprime TOUS les GameType existants (et donc casse les
 * associations Game ↔ Tag actuelles via la relation many-to-many) puis
 * insère les 56 tags par défaut catégorisés.
 *
 * Conçu pour être appelé depuis le bouton "Charger les tags par défaut"
 * de /settings, avec confirmation utilisateur.
 */
export async function seedDefaultGameTypes(): Promise<{ count: number }> {
  return db.$transaction(async (tx) => {
    // Vide la table — les associations many-to-many disparaissent en
    // même temps (jointure Prisma implicite "_GameToGameType").
    await tx.gameType.deleteMany();

    await tx.gameType.createMany({
      data: DEFAULT_GAME_TYPES.map((t) => ({
        name: t.name,
        category: t.category,
        emoji: t.emoji,
      })),
    });

    return { count: DEFAULT_GAME_TYPES.length };
  });
}
