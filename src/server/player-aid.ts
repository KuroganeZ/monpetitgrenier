// Accès serveur aux aides de jeu (PlayerAid). Seul module autorisé à
// toucher Prisma pour cette entité.
//
// La DB est la seule source de vérité : pas de fallback sur des mocks en
// production (les mocks de src/lib/player-aid/mocks.ts ne servent qu'aux
// tests / à un futur seed).

import "server-only";
import { randomBytes } from "crypto";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import {
  isPlayerAidEmpty,
  playerAidSchema,
  type PlayerAid,
} from "@/lib/validation/player-aid";

export type PlayerAidWithShare = {
  aid: PlayerAid;
  shareCode: string | null;
};

/**
 * Aide d'un jeu (contenu + shareCode), ou null si absente. Un contenu
 * stocké qui ne valide plus le schéma est traité comme absent MAIS loggé —
 * jamais remplacé silencieusement par autre chose.
 */
export async function getPlayerAid(
  gameId: string,
): Promise<PlayerAidWithShare | null> {
  const row = await db.playerAid.findUnique({
    where: { gameId },
    select: { content: true, shareCode: true },
  });
  if (!row) return null;

  const parsed = playerAidSchema.safeParse(row.content);
  if (!parsed.success) {
    logger.error("player-aid-invalid-content", {
      gameId,
      issues: parsed.error.issues.slice(0, 3),
    });
    return null;
  }
  return { aid: parsed.data, shareCode: row.shareCode };
}

/**
 * Aide par code de partage public (route /aide/[shareCode]). Une seule
 * requête légère (contenu + nom du jeu). Exclut les jeux wishlist (pas
 * en collection → pas partagés). Null si introuvable ou contenu invalide.
 */
/**
 * Résumé des aides non vides, indexé par gameId : pitch (pour les taglines
 * de la vue étagère) + présence (pour proposer « Mode table »). Une seule
 * requête pour toute la collection ; contenu invalide = ignoré (loggé par
 * les lecteurs complets, pas ici).
 */
export async function listAidSummaries(): Promise<
  Map<string, { pitch: string | null }>
> {
  const rows = await db.playerAid.findMany({
    select: { gameId: true, content: true },
  });
  const map = new Map<string, { pitch: string | null }>();
  for (const row of rows) {
    const parsed = playerAidSchema.safeParse(row.content);
    if (!parsed.success || isPlayerAidEmpty(parsed.data)) continue;
    map.set(row.gameId, { pitch: parsed.data.pitch ?? null });
  }
  return map;
}

export async function getPlayerAidByShareCode(
  shareCode: string,
): Promise<{ aid: PlayerAid; gameName: string } | null> {
  const row = await db.playerAid.findUnique({
    where: { shareCode },
    select: {
      content: true,
      game: { select: { name: true, wishlist: true } },
    },
  });
  if (!row || row.game.wishlist) return null;

  const parsed = playerAidSchema.safeParse(row.content);
  if (!parsed.success) return null;
  return { aid: parsed.data, gameName: row.game.name };
}

/** Génère un shareCode court (8 chars base64url) garanti unique. */
async function generateShareCode(): Promise<string> {
  for (let i = 0; i < 5; i++) {
    const candidate = randomBytes(6).toString("base64url");
    const existing = await db.playerAid.findUnique({
      where: { shareCode: candidate },
      select: { id: true },
    });
    if (!existing) return candidate;
  }
  throw new Error("Impossible de générer un shareCode unique");
}

/**
 * Régénère le shareCode d'une aide (révocation : les anciens liens/QR
 * partagés cessent de fonctionner). Retourne le nouveau code, ou null si
 * l'aide n'existe pas.
 */
export async function regeneratePlayerAidShareCode(
  gameId: string,
): Promise<string | null> {
  const existing = await db.playerAid.findUnique({
    where: { gameId },
    select: { id: true },
  });
  if (!existing) return null;

  const shareCode = await generateShareCode();
  await db.playerAid.update({
    where: { id: existing.id },
    data: { shareCode },
  });
  return shareCode;
}

/**
 * Upsert de l'aide d'un jeu. Le contenu doit être déjà validé (Zod) par
 * l'appelant (Server Action). Garantit un shareCode (les lignes créées
 * avant la colonne en obtiennent un ici).
 */
export async function savePlayerAid(
  gameId: string,
  content: PlayerAid,
): Promise<void> {
  const json = content as unknown as Prisma.InputJsonValue;

  const existing = await db.playerAid.findUnique({
    where: { gameId },
    select: { id: true, shareCode: true },
  });

  if (!existing) {
    const shareCode = await generateShareCode();
    await db.playerAid.create({ data: { gameId, content: json, shareCode } });
    return;
  }

  await db.playerAid.update({
    where: { id: existing.id },
    data: {
      content: json,
      // Backfill des lignes antérieures à la colonne shareCode.
      shareCode: existing.shareCode ?? (await generateShareCode()),
    },
  });
}
