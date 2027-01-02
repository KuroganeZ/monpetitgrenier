// La ludothèque partagée : un lien /l/[code] qui montre la collection en
// lecture seule à des amis, sans compte. Seul module à toucher à
// User.libraryShareCode (cf. CLAUDE.md, couches).
//
// Le lien historique conserve exactement son périmètre (pas de notes).
// Un lien invité distinct et explicite ouvre aussi les notes de jeu et Griotte.
// Aucun partage ne donne accès aux prix, rangements, prêts ou parties.

import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";

const WORKSPACE_CODE = /^g56_[A-Za-z0-9_-]{43}$/;

/** Le partage étendu est une autorisation distincte, jamais déduite d'un
 * paramètre, d'une session du propriétaire ou du lien classique. */
export async function resolveLibraryAccess(code: string) {
  if (WORKSPACE_CODE.test(code)) {
    // La collection Game n'est pas partitionnée par propriétaire. Une seule
    // lecture bornée (même snapshot SQL) vérifie donc l'unicité du compte
    // ET son code; une installation multi-compte ne peut ouvrir ce partage.
    const owners = await db.user.findMany({ take: 2, select: { id: true, name: true, workspaceGuestCode: true } });
    const owner = owners[0];
    return owners.length === 1 && owner.workspaceGuestCode === code
      ? { ownerId: owner.id, ownerName: owner.name, workspace: true } : null;
  }
  if (!code || code.length > 128) return null;
  const owner = await db.user.findUnique({ where: { libraryShareCode: code }, select: { id: true, name: true } });
  return owner ? { ownerId: owner.id, ownerName: owner.name, workspace: false } : null;
}

export async function getWorkspaceGuestCode(userId: string): Promise<string | null> {
  const owners = await db.user.findMany({ take: 2, select: { id: true, workspaceGuestCode: true } });
  return owners.length === 1 && owners[0].id === userId ? owners[0].workspaceGuestCode : null;
}

export async function renewWorkspaceGuestCode(userId: string): Promise<string> {
  const owners = await db.user.findMany({ take: 2, select: { id: true } });
  if (owners.length !== 1 || owners[0].id !== userId) throw new Error("Espace invité indisponible sur cette installation.");
  const code = `g56_${randomBytes(32).toString("base64url")}`;
  await db.user.update({ where: { id: userId }, data: { workspaceGuestCode: code }, select: { id: true } });
  return code;
}

export async function disableWorkspaceGuest(userId: string): Promise<void> {
  await db.user.update({ where: { id: userId }, data: { workspaceGuestCode: null }, select: { id: true } });
}

/** Le code du lien, ou null si le partage est coupé. */
export async function getLibraryShareCode(userId: string): Promise<string | null> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { libraryShareCode: true },
  });
  return user?.libraryShareCode ?? null;
}

/**
 * Ouvre le partage, ou le renouvelle : un nouveau code aléatoire (8
 * caractères base64url), et les anciens liens cessent de marcher.
 */
export async function renewLibraryShareCode(userId: string): Promise<string> {
  for (let i = 0; i < 5; i++) {
    const code = randomBytes(6).toString("base64url");
    const taken = await db.user.findUnique({
      where: { libraryShareCode: code },
      select: { id: true },
    });
    if (taken) continue;
    await db.user.update({ where: { id: userId }, data: { libraryShareCode: code } });
    return code;
  }
  throw new Error("Impossible de générer un code de partage unique");
}

/** Coupe le partage : le lien renvoie « introuvable ». */
export async function disableLibraryShare(userId: string): Promise<void> {
  await db.user.update({ where: { id: userId }, data: { libraryShareCode: null } });
}

/** La collection derrière un lien, ou null si le lien n'existe pas (ou plus). */
export async function getSharedLibrary(code: string) {
  const access = await resolveLibraryAccess(code);
  if (!access) return null;
  const games = await db.game.findMany({
    where: { partedAt: null, parentGameId: null },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      imageUrl: true,
      thumbnailUrl: true,
      minPlayers: true,
      maxPlayers: true,
      durationMin: true,
      durationMax: true,
      complexity: true,
      extensions: {
        where: { partedAt: null },
        select: { id: true },
      },
    },
  });
  if (!access.workspace) return { ownerName: access.ownerName, workspace: false, games };
  const notes = await db.personalGameNote.findMany({
    where: { userId: access.ownerId, gameId: { in: games.map(g => g.id) } },
    select: { gameId: true, rating: true },
  });
  const ratings = new Map(notes.map(n => [n.gameId, { rating: n.rating }]));
  return { ownerName: access.ownerName, workspace: true, games: games.map(g => ({ ...g, personalNote: ratings.get(g.id) ?? null })) };
}

export type SharedLibraryGame = NonNullable<
  Awaited<ReturnType<typeof getSharedLibrary>>
>["games"][number];

/** R58: same catalogue presentation, but only fields already permitted on
 * R56 guest game cards/details. No owner listGames(), journal or full Note. */
export async function getWorkspaceGuestCatalogue(code: string) {
  const access = await resolveLibraryAccess(code);
  if (!access?.workspace) return null;
  const games = await db.game.findMany({
    where: { partedAt: null },
    orderBy: { name: "asc" },
    select: {
      id: true, name: true, imageUrl: true, thumbnailUrl: true,
      minPlayers: true, maxPlayers: true, durationMin: true, durationMax: true,
      complexity: true, minAge: true, bggRating: true, description: true,
      designer: true, publisher: true,
      types: { select: { id: true, name: true, category: true, emoji: true } },
      parentGame: { select: { id: true, name: true } },
      extensions: { where: { partedAt: null }, select: { id: true, name: true }, orderBy: { name: "asc" } },
    },
  });
  const notes = await db.personalGameNote.findMany({
    where: { userId: access.ownerId, gameId: { in: games.map(g => g.id) } },
    select: { gameId: true, rating: true },
  });
  const ratings = new Map(notes.map(n => [n.gameId, { rating: n.rating }]));
  // Authorization has to survive the catalogue read, even when it is slow.
  const current = await resolveLibraryAccess(code);
  if (!current?.workspace || current.ownerId !== access.ownerId) return null;
  return games.map(game => ({ ...game, personalNote: ratings.get(game.id) ?? null }));
}
