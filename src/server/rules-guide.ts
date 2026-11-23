// Accès serveur aux guides des règles (RulesGuide). Seul module autorisé à
// toucher Prisma pour cette entité.
//
// Même contrat que player-aid.ts : la DB est la seule source de vérité, et un
// contenu stocké qui ne valide plus le schéma est traité comme absent MAIS
// loggé — jamais remplacé silencieusement.

import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { rulesGuideSchema, type RulesGuide } from "@/lib/validation/rules-guide";

export type StoredRulesGuide = { guide: RulesGuide; updatedAt: Date };

function parseStored(
  gameId: string,
  row: { content: Prisma.JsonValue; updatedAt: Date },
): StoredRulesGuide | null {
  const parsed = rulesGuideSchema.safeParse(row.content);
  if (!parsed.success) {
    logger.error("rules-guide-invalid-content", {
      gameId,
      issues: parsed.error.issues.slice(0, 3),
    });
    return null;
  }
  return { guide: parsed.data, updatedAt: row.updatedAt };
}

/** Guide d'un jeu (propriétaire), ou null si absent / invalide. */
export async function getRulesGuide(gameId: string): Promise<StoredRulesGuide | null> {
  const row = await db.rulesGuide.findUnique({
    where: { gameId },
    select: { content: true, updatedAt: true },
  });
  return row ? parseStored(gameId, row) : null;
}

/**
 * Guide d'un jeu pour un INVITÉ de soirée. Même règle d'accès que la fiche
 * invité (getGameForGuest) : le jeu doit être proposé à la soirée de ce
 * shareCode, et ne pas être en wishlist. La règle est dans le `where`,
 * pas dans un filtre d'affichage.
 */
export async function getRulesGuideForGuest(
  shareCode: string,
  gameId: string,
): Promise<(StoredRulesGuide & { gameName: string }) | null> {
  const row = await db.rulesGuide.findFirst({
    where: {
      gameId,
      game: { wishlist: false, nightGames: { some: { night: { shareCode } } } },
    },
    select: { content: true, updatedAt: true, game: { select: { name: true } } },
  });
  if (!row) return null;
  const stored = parseStored(gameId, row);
  return stored ? { ...stored, gameName: row.game.name } : null;
}

/** Crée ou remplace entièrement le guide d'un jeu. Contenu déjà validé. */
export async function saveRulesGuide(gameId: string, guide: RulesGuide): Promise<void> {
  const content = guide as unknown as Prisma.InputJsonValue;
  await db.rulesGuide.upsert({
    where: { gameId },
    create: { gameId, content },
    update: { content },
  });
}

export async function deleteRulesGuide(gameId: string): Promise<void> {
  await db.rulesGuide.deleteMany({ where: { gameId } });
}
