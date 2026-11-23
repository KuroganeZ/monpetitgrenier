// La liste de cadeaux : un lien /cadeaux/[code] qui montre la wishlist à
// des proches, sans compte, pour qu'ils réservent un jeu à offrir. Seul
// module à toucher à User.giftListCode et à GiftReservation (cf.
// CLAUDE.md, couches).
//
// La surprise d'abord : rien ici ne renvoie au propriétaire QUELS jeux
// sont réservés. Il n'a qu'un compteur (countGiftReservations). Ce que
// voit chacun est décidé par lib/gift-list.ts (giftState).
//
// Une réservation ne vaut que tant que le jeu est en wishlist. Plusieurs
// chemins sortent un jeu de la wishlist (« Je l'ai ! », sélection
// multiple, import BGG, départ de la collection) : plutôt que de les
// modifier tous, on efface les réservations périmées à chaque lecture
// (purgeStaleReservations). Le jeu reçu à Noël passe en collection, et sa
// réservation disparaît sans que personne n'ait rien à faire.

import "server-only";
import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { MAX_GIFTS_PER_BROWSER } from "@/lib/gift-list";
import { sortWishes } from "@/lib/wishes";

/** Les jeux qu'on peut offrir : la wishlist, hors jeux partis. */
const GIFTABLE = { wishlist: true, partedAt: null } satisfies Prisma.GameWhereInput;

// ─── Le lien (côté propriétaire) ────────────────────────────────────────────

/** Le code du lien, ou null si la liste n'est pas partagée. */
export async function getGiftListCode(userId: string): Promise<string | null> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { giftListCode: true },
  });
  return user?.giftListCode ?? null;
}

/**
 * Ouvre la liste, ou renouvelle son lien : un nouveau code aléatoire (8
 * caractères base64url), les anciens liens cessent de marcher. Les
 * réservations, elles, restent : un cadeau déjà acheté le reste.
 */
export async function renewGiftListCode(userId: string): Promise<string> {
  for (let i = 0; i < 5; i++) {
    const code = randomBytes(6).toString("base64url");
    const taken = await db.user.findUnique({
      where: { giftListCode: code },
      select: { id: true },
    });
    if (taken) continue;
    await db.user.update({ where: { id: userId }, data: { giftListCode: code } });
    return code;
  }
  throw new Error("Impossible de générer un code de liste unique");
}

/** Coupe le lien : il renvoie « introuvable ». Les réservations restent. */
export async function disableGiftList(userId: string): Promise<void> {
  await db.user.update({ where: { id: userId }, data: { giftListCode: null } });
}

/** Efface les réservations des jeux sortis de la wishlist. */
async function purgeStaleReservations(): Promise<void> {
  await db.giftReservation.deleteMany({ where: { game: { NOT: GIFTABLE } } });
}

/** Le compteur neutre du propriétaire : combien de jeux sont réservés, sur
 *  combien. Jamais lesquels. */
export async function countGiftReservations(): Promise<{ reserved: number; total: number }> {
  await purgeStaleReservations();
  const [reserved, total] = await Promise.all([
    db.giftReservation.count(),
    db.game.count({ where: GIFTABLE }),
  ]);
  return { reserved, total };
}

// ─── La liste (côté proche) ─────────────────────────────────────────────────

/**
 * La liste derrière un lien, ou null si le lien n'existe pas (ou plus).
 * Chaque jeu porte sa réservation brute : la page la passe à giftState()
 * et n'envoie au navigateur que l'état calculé (jamais le cookie d'un
 * autre).
 */
export async function getGiftList(code: string) {
  const owner = await db.user.findUnique({
    where: { giftListCode: code },
    select: { name: true },
  });
  if (!owner) return null;
  await purgeStaleReservations();
  const games = await db.game.findMany({
    where: GIFTABLE,
    select: {
      id: true,
      name: true,
      bggId: true,
      imageUrl: true,
      thumbnailUrl: true,
      minPlayers: true,
      maxPlayers: true,
      durationMin: true,
      durationMax: true,
      createdAt: true,
      parentGame: { select: { name: true } },
      personalNote: { select: { wishPriority: true, priceCents: true } },
      giftReservation: { select: { cookieId: true, name: true } },
    },
  });
  return { ownerName: owner.name, games: sortWishes(games) };
}

export type GiftResult =
  | { ok: true }
  | { ok: false; reason: "not-found" | "taken" | "too-many" };

/**
 * Réserve un jeu pour ce navigateur. « taken » si quelqu'un l'a pris
 * entre-temps (gameId est unique : deux proches qui cliquent en même
 * temps, un seul gagne).
 */
export async function reserveGift(input: {
  code: string;
  gameId: string;
  name: string;
  cookieId: string;
}): Promise<GiftResult> {
  const owner = await db.user.findUnique({
    where: { giftListCode: input.code },
    select: { id: true },
  });
  if (!owner) return { ok: false, reason: "not-found" };
  const game = await db.game.findFirst({
    where: { id: input.gameId, ...GIFTABLE },
    select: { id: true },
  });
  if (!game) return { ok: false, reason: "not-found" };

  const mine = await db.giftReservation.count({ where: { cookieId: input.cookieId } });
  if (mine >= MAX_GIFTS_PER_BROWSER) return { ok: false, reason: "too-many" };

  try {
    await db.giftReservation.create({
      data: { gameId: game.id, name: input.name, cookieId: input.cookieId },
    });
    return { ok: true };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return { ok: false, reason: "taken" };
    }
    throw err;
  }
}

/** Annule la réservation de ce navigateur sur ce jeu (sans effet sinon). */
export async function cancelGift(input: {
  code: string;
  gameId: string;
  cookieId: string;
}): Promise<GiftResult> {
  const owner = await db.user.findUnique({
    where: { giftListCode: input.code },
    select: { id: true },
  });
  if (!owner) return { ok: false, reason: "not-found" };
  await db.giftReservation.deleteMany({
    where: { gameId: input.gameId, cookieId: input.cookieId },
  });
  return { ok: true };
}
