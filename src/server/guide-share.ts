// Le lien invité d'un guide des règles : /g/[code], la première partie
// recommandée par le livret, avec les étapes que l'hôte a gardées. Seul
// module à toucher RulesGuide.guestShareCode / guestEtapes.
//
// Indépendant des soirées : le lien ne mène qu'à un jeu et à son guide.
// Jamais d'identifiant de soirée, de prénom, de RSVP ni de liste de jeux.

import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import {rawRulesQuarantined,quarantinedRawContent} from "./griotte-raw-quarantine";
import { parseStoredGuide, type StoredRulesGuide } from "@/server/rules-guide";

export type GuestGuideShare = { code: string | null; etapes: string[] };

/** Le lien et les étapes gardées d'un guide (propriétaire), ou null sans guide. */
export async function getGuestGuideShare(gameId: string): Promise<GuestGuideShare | null> {
  if(await rawRulesQuarantined(gameId))return null;
  const row = await db.rulesGuide.findUnique({
    where: { gameId },
    select: { guestShareCode: true, guestEtapes: true },
  });
  return row ? { code: row.guestShareCode, etapes: row.guestEtapes } : null;
}

async function freshCode(): Promise<string> {
  for (let i = 0; i < 5; i++) {
    const code = randomBytes(6).toString("base64url");
    const taken = await db.rulesGuide.findUnique({
      where: { guestShareCode: code },
      select: { id: true },
    });
    if (!taken) return code;
  }
  throw new Error("Impossible de générer un code de partage unique");
}

/**
 * Enregistre les étapes validées par l'hôte et ouvre le lien s'il n'existe
 * pas encore (le lien existant reste le même). Étapes déjà vérifiées.
 */
export async function saveGuestGuideShare(gameId: string, etapes: string[]): Promise<string> {
  const current = await getGuestGuideShare(gameId);
  if (!current) throw new Error("Pas de guide pour ce jeu");
  const code = current.code ?? (await freshCode());
  await db.rulesGuide.update({
    where: { gameId },
    data: { guestShareCode: code, guestEtapes: etapes },
  });
  return code;
}

/** Nouveau code : l'ancien lien cesse de marcher. Les étapes restent. */
export async function renewGuestGuideCode(gameId: string): Promise<string> {
  if(await rawRulesQuarantined(gameId))throw new Error("Guide temporairement protégé.");
  const code = await freshCode();
  await db.rulesGuide.update({ where: { gameId }, data: { guestShareCode: code } });
  return code;
}

/** Coupe le lien : il affiche « Ce guide n'est pas disponible ». */
export async function disableGuestGuideShare(gameId: string): Promise<void> {
  await db.rulesGuide.update({ where: { gameId }, data: { guestShareCode: null } });
}

/**
 * Le guide derrière un lien invité : le guide, le nom du jeu et les étapes
 * gardées. null si le lien n'existe pas (ou plus), si le jeu est parti ou
 * si le guide est illisible.
 */
export async function getGuideByGuestCode(
  code: string,
): Promise<(StoredRulesGuide & { gameId: string; gameName: string; etapes: string[] }) | null> {
  const row = await db.rulesGuide.findFirst({
    where: { guestShareCode: code, game: { partedAt: null } },
    select: {
      gameId: true,
      content: true,
      updatedAt: true,
      guestEtapes: true,
      game: { select: { name: true } },
    },
  });
  if (!row||quarantinedRawContent(row.content)||await rawRulesQuarantined(row.gameId)) return null;
  const stored = parseStoredGuide(row.gameId, row);
  return stored ? { ...stored, gameId: row.gameId, gameName: row.game.name, etapes: row.guestEtapes } : null;
}
