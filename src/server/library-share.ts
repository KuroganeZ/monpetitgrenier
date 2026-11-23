// La ludothèque partagée : un lien /l/[code] qui montre la collection en
// lecture seule à des amis, sans compte. Seul module à toucher à
// User.libraryShareCode (cf. CLAUDE.md, couches).
//
// Ce que le lien montre : les jeux de la collection (ni la wishlist, ni
// les jeux partis), et pour chacun ce que voit un invité de soirée
// (GuestGame). Jamais les notes perso, prix, rangement, prêts ou parties.

import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";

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
  const owner = await db.user.findUnique({
    where: { libraryShareCode: code },
    select: { name: true },
  });
  if (!owner) return null;
  const games = await db.game.findMany({
    where: { wishlist: false, partedAt: null, parentGameId: null },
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
      wishlist: true,
      extensions: {
        where: { wishlist: false, partedAt: null },
        select: { id: true },
      },
    },
  });
  return { ownerName: owner.name, games };
}

export type SharedLibraryGame = NonNullable<
  Awaited<ReturnType<typeof getSharedLibrary>>
>["games"][number];
