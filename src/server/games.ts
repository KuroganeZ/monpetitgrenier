// Accès serveur aux jeux. SEUL module autorisé à toucher Prisma pour les jeux.
//
// Convention :
//   - Fonctions read-only ici (listGames, getGameById)
//   - Fonctions write ici aussi (createGame), mais appelées UNIQUEMENT depuis
//     une Server Action (qui fait l'auth check et la validation).

import "server-only";
import type { Prisma } from "@prisma/client";
import { GameSource } from "@prisma/client";
import { db } from "@/lib/db";
import type { BggGameDetails } from "@/lib/bgg";
import { slugify } from "@/lib/slug";
import { normalizeForDb, type GameFormValues } from "@/lib/validation/game";

export type GameWithNote = Prisma.GameGetPayload<{
  include: { personalNote: true; types: true };
}>;

/**
 * Liste les jeux, avec filtre optionnel sur `wishlist`.
 * - `wishlist: false` → uniquement les jeux possédés (bibliothèque)
 * - `wishlist: true`  → uniquement les jeux en wishlist
 * - filtre absent     → tous les jeux confondus
 */
export async function listGames(
  filter?: { wishlist?: boolean },
): Promise<GameWithNote[]> {
  return db.game.findMany({
    where: filter?.wishlist != null ? { wishlist: filter.wishlist } : undefined,
    orderBy: { name: "asc" },
    include: { personalNote: true, types: true },
  });
}

export async function getGameById(id: string): Promise<GameWithNote | null> {
  return db.game.findUnique({
    where: { id },
    include: { personalNote: true, types: true },
  });
}

/** Trouve un slug libre en suffixant -2, -3, ... si besoin. */
async function findFreeSlug(base: string): Promise<string> {
  let candidate = base;
  let suffix = 2;
  while (
    await db.game.findUnique({
      where: { slug: candidate },
      select: { id: true },
    })
  ) {
    candidate = `${base}-${suffix++}`;
  }
  return candidate;
}

/**
 * Crée un jeu (manuel) et éventuellement une note personnelle associée.
 * À appeler depuis une Server Action qui a déjà fait l'auth + validation.
 */
export async function createGame(
  input: GameFormValues,
  ownerId: string,
): Promise<{ id: string }> {
  const data = normalizeForDb(input);
  const slug = await findFreeSlug(slugify(data.name));

  const hasNote = data.rating != null || data.comment != null;

  const created = await db.$transaction(async (tx) => {
    const game = await tx.game.create({
      data: {
        name: data.name,
        slug,
        source: GameSource.MANUAL,
        minPlayers: data.minPlayers,
        maxPlayers: data.maxPlayers,
        durationMin: data.durationMin,
        durationMax: data.durationMax,
        complexity: data.complexity,
        minAge: data.minAge,
        description: data.description,
        rules: data.rules,
        publisher: data.publisher,
        designer: data.designer,
        wishlist: data.wishlist,
        imageUrl: data.imageUrl,
        types: data.typeIds.length
          ? { connect: data.typeIds.map((id) => ({ id })) }
          : undefined,
      },
      select: { id: true },
    });

    if (hasNote) {
      await tx.personalGameNote.create({
        data: {
          userId: ownerId,
          gameId: game.id,
          rating: data.rating,
          comment: data.comment,
        },
      });
    }

    return game;
  });

  return { id: created.id };
}

/**
 * Met à jour un jeu existant + sa note personnelle.
 * - Si le nom change, on régénère le slug (en cherchant un slug libre).
 * - Note perso : upsert si rating/comment présent, delete sinon.
 */
export async function updateGame(
  id: string,
  input: GameFormValues,
  ownerId: string,
): Promise<{ id: string }> {
  const data = normalizeForDb(input);

  const existing = await db.game.findUnique({
    where: { id },
    select: { name: true },
  });
  if (!existing) throw new Error("Jeu introuvable");

  const slug =
    existing.name === data.name ? undefined : await findFreeSlug(slugify(data.name));

  const hasNote = data.rating != null || data.comment != null;

  await db.$transaction(async (tx) => {
    await tx.game.update({
      where: { id },
      data: {
        name: data.name,
        ...(slug !== undefined ? { slug } : {}),
        minPlayers: data.minPlayers,
        maxPlayers: data.maxPlayers,
        durationMin: data.durationMin,
        durationMax: data.durationMax,
        complexity: data.complexity,
        minAge: data.minAge,
        description: data.description,
        rules: data.rules,
        publisher: data.publisher,
        designer: data.designer,
        wishlist: data.wishlist,
        imageUrl: data.imageUrl,
        // set: remplace les types par la nouvelle liste (utile aussi pour
        // vider via [] si l'utilisateur a tout décoché).
        types: { set: data.typeIds.map((id) => ({ id })) },
      },
    });

    if (hasNote) {
      await tx.personalGameNote.upsert({
        where: { gameId: id },
        update: { rating: data.rating, comment: data.comment, userId: ownerId },
        create: {
          gameId: id,
          userId: ownerId,
          rating: data.rating,
          comment: data.comment,
        },
      });
    } else {
      await tx.personalGameNote.deleteMany({ where: { gameId: id } });
    }
  });

  return { id };
}

/**
 * Crée un jeu à partir des détails BGG.
 * Le caller doit avoir déjà vérifié qu'aucun Game avec ce bggId n'existe.
 *
 * `wishlist` permet de pré-classer le jeu dans la wishlist au moment de
 * l'import — utile quand l'import est déclenché depuis la page /wishlist.
 */
export async function createGameFromBgg(
  details: BggGameDetails,
  options: { wishlist?: boolean } = {},
): Promise<{ id: string }> {
  const slug = await findFreeSlug(slugify(details.name));

  const game = await db.game.create({
    data: {
      name: details.name,
      slug,
      source: GameSource.BGG,
      bggId: details.bggId,
      minPlayers: details.minPlayers,
      maxPlayers: details.maxPlayers,
      durationMin: details.minPlayTime,
      durationMax: details.maxPlayTime,
      complexity: details.complexity,
      minAge: details.minAge,
      description: details.description,
      imageUrl: details.imageUrl,
      publisher: details.publisher,
      designer: details.designer,
      wishlist: options.wishlist ?? false,
    },
    select: { id: true },
  });
  return game;
}

/**
 * Bascule le statut wishlist d'un jeu (inverse le flag actuel).
 * Retourne le nouveau statut. Idempotent côté caller : un second appel
 * remet dans l'état initial.
 *
 * Levé en erreur si le jeu n'existe pas.
 */
export async function toggleGameWishlist(
  id: string,
): Promise<{ wishlist: boolean }> {
  const game = await db.game.findUnique({
    where: { id },
    select: { wishlist: true },
  });
  if (!game) throw new Error("Jeu introuvable");

  const updated = await db.game.update({
    where: { id },
    data: { wishlist: !game.wishlist },
    select: { wishlist: true },
  });
  return { wishlist: updated.wishlist };
}

/**
 * Supprime un jeu si possible.
 * Règles :
 *  - refus si le jeu est proposé dans une soirée à venir → message actionnable
 *  - refus si le jeu apparaît dans une soirée passée → préserve l'historique
 *  - sinon, suppression (cascade sur PersonalGameNote via le schéma)
 */
export async function deleteGame(
  id: string,
): Promise<{ ok: true } | { ok: false; reason: string }> {
  const now = new Date();

  const upcomingCount = await db.nightGame.count({
    where: { gameId: id, night: { date: { gte: now } } },
  });
  if (upcomingCount > 0) {
    return {
      ok: false,
      reason: `Ce jeu est proposé dans ${upcomingCount} soirée${
        upcomingCount > 1 ? "s" : ""
      } à venir. Retire-le de ces soirées avant de le supprimer.`,
    };
  }

  const pastCount = await db.nightGame.count({
    where: { gameId: id, night: { date: { lt: now } } },
  });
  if (pastCount > 0) {
    return {
      ok: false,
      reason: `Ce jeu apparaît dans ${pastCount} soirée${
        pastCount > 1 ? "s" : ""
      } passée${pastCount > 1 ? "s" : ""}. Pour préserver l'historique, il ne peut pas être supprimé.`,
    };
  }

  await db.game.delete({ where: { id } });
  return { ok: true };
}

/** Convertit un jeu issu de la DB en valeurs pour pré-remplir GameForm. */
export function gameToFormValues(game: GameWithNote): GameFormValues {
  return {
    name: game.name,
    description: game.description ?? "",
    rules: game.rules ?? "",
    minPlayers: game.minPlayers,
    maxPlayers: game.maxPlayers,
    durationMin: game.durationMin,
    durationMax: game.durationMax,
    complexity: game.complexity,
    minAge: game.minAge,
    publisher: game.publisher ?? "",
    designer: game.designer ?? "",
    wishlist: game.wishlist,
    typeIds: game.types.map((t) => t.id),
    imageUrl: game.imageUrl ?? "",
    rating: game.personalNote?.rating ?? null,
    comment: game.personalNote?.comment ?? "",
  };
}
