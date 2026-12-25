import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { EMPTY_FOCUS, type FocusIntent, type FocusState } from "@/lib/game-focus";

const focusSelect = { play: true, learn: true } as const;

async function assertFocusGame(gameId: string, client: Prisma.TransactionClient = db) {
  const game = await client.game.findFirst({
    where: { id: gameId, partedAt: null },
    select: { id: true },
  });
  if (!game) throw new Error("Jeu introuvable.");
}

export async function getGameFocus(ownerId: string, gameId: string, client: Prisma.TransactionClient = db): Promise<FocusState> {
  await assertFocusGame(gameId, client);
  return (await client.gameFocus.findUnique({
    where: { ownerId_gameId: { ownerId, gameId } },
    select: focusSelect,
  })) ?? EMPTY_FOCUS;
}

/** Les jeux vendus ou donnés ne polluent pas la sélection visible. */
export async function listGameFocuses(ownerId: string, client: Prisma.TransactionClient = db) {
  return client.gameFocus.findMany({
    where: { ownerId, OR: [{ play: true }, { learn: true }], game: { partedAt: null } },
    select: {
      gameId: true, play: true, learn: true,
      game: { select: { name: true, rulesGuide: { select: { id: true } } } },
    },
    orderBy: { game: { name: "asc" } },
  });
}

/** Une écriture explicite, idempotente et limitée à une seule intention.
 * Les deux choix peuvent être modifiés indépendamment, sans effacer l'autre.
 * Garder la ligne inactive évite une suppression concurrente avec l'autre choix.
 */
export async function setGameFocus(
  ownerId: string,
  gameId: string,
  intent: FocusIntent,
  active: boolean,
  client: Prisma.TransactionClient = db,
): Promise<FocusState> {
  await assertFocusGame(gameId, client);
  const values = intent === "play" ? { play: active } : { learn: active };
  return client.gameFocus.upsert({
    where: { ownerId_gameId: { ownerId, gameId } },
    create: { ownerId, gameId, ...values },
    update: values,
    select: focusSelect,
  });
}
