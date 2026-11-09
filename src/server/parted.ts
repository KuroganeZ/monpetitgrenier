// « Je m'en suis séparé » : un jeu vendu ou donné quitte la collection, mais
// son histoire reste (parties, scores, classements). SEUL module autorisé à
// toucher Prisma pour ce statut (cf. CLAUDE.md, couches). Appelé UNIQUEMENT
// depuis une Server Action (auth + Zod faits en amont).

import "server-only";
import { db } from "@/lib/db";

type Result = { ok: true } | { ok: false; error: string };

/**
 * Le jeu part, avec ses extensions possédées qui ne sont pas prêtées : on
 * vend rarement la boîte de base sans elles. Il est retiré des soirées à
 * venir ; les soirées passées ne bougent pas.
 *
 * Le jeu lui-même doit d'abord être rendu s'il est prêté : il n'est pas
 * entre nos mains, on ne peut pas s'en séparer.
 */
export async function partGame(id: string): Promise<Result> {
  const game = await db.game.findUnique({
    where: { id },
    select: {
      wishlist: true,
      partedAt: true,
      loans: { where: { returnedAt: null }, select: { id: true } },
    },
  });
  if (!game || game.wishlist) {
    return { ok: false, error: "Ce jeu n'est pas dans ta collection." };
  }
  if (game.partedAt) return { ok: true };
  if (game.loans.length > 0) {
    return {
      ok: false,
      error: "Ce jeu est prêté : marque-le comme rendu d'abord.",
    };
  }

  const now = new Date();
  await db.$transaction([
    db.game.updateMany({
      where: {
        OR: [
          { id },
          {
            parentGameId: id,
            wishlist: false,
            partedAt: null,
            loans: { none: { returnedAt: null } },
          },
        ],
      },
      data: { partedAt: now },
    }),
    db.nightGame.deleteMany({
      where: { gameId: id, night: { date: { gte: now } } },
    }),
  ]);
  return { ok: true };
}

/**
 * Le jeu revient, avec les extensions parties EN MÊME TEMPS que lui : la
 * date identique les désigne. Une extension partie seule avant reste partie.
 */
export async function bringGameBack(id: string): Promise<Result> {
  const game = await db.game.findUnique({
    where: { id },
    select: { partedAt: true },
  });
  if (!game) return { ok: false, error: "Jeu introuvable." };
  if (!game.partedAt) return { ok: true };

  await db.game.updateMany({
    where: {
      OR: [{ id }, { parentGameId: id, partedAt: game.partedAt }],
    },
    data: { partedAt: null },
  });
  return { ok: true };
}
