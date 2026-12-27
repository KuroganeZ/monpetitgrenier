// Accès serveur aux guides des règles (RulesGuide). Seul module autorisé à
// toucher Prisma pour cette entité.
//
// La DB est la seule source de vérité, et un
// contenu stocké qui ne valide plus le schéma est traité comme absent MAIS
// loggé — jamais remplacé silencieusement.

import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import {
  rulesGuideSchema,
  type GuideStatut,
  type RulesGuide,
} from "@/lib/validation/rules-guide";

export type StoredRulesGuide = { guide: RulesGuide; updatedAt: Date };

export function parseStoredGuide(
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
  return row ? parseStoredGuide(gameId, row) : null;
}

/**
 * Guide d'un jeu pour un INVITÉ de soirée. Même règle d'accès que la fiche
 * invité (getGameForGuest) : le jeu doit être proposé à la soirée de ce
 * shareCode. La règle est dans le `where`,
 * pas dans un filtre d'affichage.
 */
export async function getRulesGuideForGuest(
  shareCode: string,
  gameId: string,
): Promise<(StoredRulesGuide & { gameName: string }) | null> {
  const row = await db.rulesGuide.findFirst({
    where: {
      gameId,
      game: { nightGames: { some: { night: { shareCode } } } },
    },
    select: { content: true, updatedAt: true, game: { select: { name: true } } },
  });
  if (!row) return null;
  const stored = parseStoredGuide(gameId, row);
  return stored ? { ...stored, gameName: row.game.name } : null;
}

/**
 * Guide d'un jeu pour un AMI qui a le lien de la ludothèque partagée. Même
 * règle d'accès que la fiche partagée (getGameForLibraryShare) : le lien
 * doit être valide, le jeu pas cédé. Lien révoqué : null.
 */
export async function getRulesGuideForLibraryShare(
  shareCode: string,
  gameId: string,
): Promise<(StoredRulesGuide & { gameName: string }) | null> {
  const owner = await db.user.findUnique({
    where: { libraryShareCode: shareCode },
    select: { id: true },
  });
  if (!owner) return null;
  const row = await db.rulesGuide.findFirst({
    where: { gameId, game: { partedAt: null } },
    select: { content: true, updatedAt: true, game: { select: { name: true } } },
  });
  if (!row) return null;
  const stored = parseStoredGuide(gameId, row);
  return stored ? { ...stored, gameName: row.game.name } : null;
}

/** Crée ou remplace entièrement le guide d'un jeu. Contenu déjà validé. */
export async function saveRulesGuide(gameId: string, guide: RulesGuide, client: Prisma.TransactionClient = db): Promise<void> {
  const content = guide as unknown as Prisma.InputJsonValue;
  await client.rulesGuide.upsert({
    where: { gameId },
    create: { gameId, content },
    update: { content },
  });
}

/**
 * Change le statut d'un guide existant (brouillon ↔ validé) sans toucher
 * au reste du contenu. false si le jeu n'a pas de guide lisible.
 */
export async function setRulesGuideStatut(
  gameId: string,
  statut: GuideStatut,
): Promise<boolean> {
  const stored = await getRulesGuide(gameId);
  if (!stored) return false;
  await saveRulesGuide(gameId, { ...stored.guide, statut });
  return true;
}

export async function deleteRulesGuide(gameId: string): Promise<void> {
  await db.rulesGuide.deleteMany({ where: { gameId } });
}

/**
 * Les jeux dont le guide a une feuille de score (`jeu.decompte`), pour le
 * badge « Guide » de l'écran « Une partie ». Une seule requête, et légère :
 * Postgres regarde le champ dans le JSONB au lieu de renvoyer chaque guide
 * entier pour le valider. La contrepartie : un guide devenu invalide mais
 * qui garde son décompte a quand même son badge — la feuille, elle, ne
 * s'affichera pas (getRulesGuide le traite comme absent, et le logge).
 */
export async function listGameIdsWithScoreSheet(): Promise<Set<string>> {
  const rows = await db.$queryRaw<{ gameId: string }[]>`
    SELECT "gameId" FROM "RulesGuide"
    WHERE jsonb_typeof("content"->'jeu'->'decompte') = 'array'
      AND jsonb_array_length("content"->'jeu'->'decompte') > 0
  `;
  return new Set(rows.map((r) => r.gameId));
}

/** Catalogue propriétaire : uniquement les boîtes conservées et les guides
 * toujours lisibles par le schéma. L'ordre est la date de mise à jour, pas
 * une prétendue date de consultation. Aucun contenu de règles au client. */
export async function listOwnerGuideCatalog() {
  const rows = await db.rulesGuide.findMany({
    where: { game: { partedAt: null } },
    orderBy: [{ updatedAt: "desc" }, { gameId: "asc" }],
    select: {
      gameId: true, content: true, updatedAt: true,
      game: { select: { name: true, imageUrl: true, thumbnailUrl: true } },
    },
  });
  return rows.flatMap(row => {
    const stored = parseStoredGuide(row.gameId, row);
    return stored ? [{
      id: row.gameId, ...row.game,
      updatedAt: stored.updatedAt.toISOString(),
    }] : [];
  });
}
