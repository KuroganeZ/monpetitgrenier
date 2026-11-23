// Lecture de toute la collection pour l'export (Paramètres → Données).
// La mise en forme CSV / JSON est dans lib/collection-export.ts.

import "server-only";
import { db } from "@/lib/db";
import type { ExportGame } from "@/lib/collection-export";

/** Tous les jeux, collection et envies, par ordre alphabétique. */
export async function listGamesForExport(): Promise<ExportGame[]> {
  const games = await db.game.findMany({
    orderBy: { name: "asc" },
    include: {
      parentGame: { select: { name: true } },
      types: { select: { name: true }, orderBy: { name: "asc" } },
      personalNote: {
        select: {
          rating: true,
          comment: true,
          priceCents: true,
          wishPriority: true,
        },
      },
      // La plus récente seulement : sa date suffit.
      plays: { select: { playedAt: true }, orderBy: { playedAt: "desc" }, take: 1 },
      _count: { select: { plays: true } },
    },
  });

  return games.map((g) => ({
    name: g.name,
    wishlist: g.wishlist,
    parentName: g.parentGame?.name ?? null,
    minPlayers: g.minPlayers,
    maxPlayers: g.maxPlayers,
    durationMin: g.durationMin,
    durationMax: g.durationMax,
    complexity: g.complexity,
    minAge: g.minAge,
    rating: g.personalNote?.rating ?? null,
    comment: g.personalNote?.comment ?? null,
    bggRating: g.bggRating,
    // Un même nom peut exister dans deux catégories (« Abstrait » type de
    // jeu et ambiance) : sans la catégorie, on ne l'écrit qu'une fois.
    tags: [...new Set(g.types.map((t) => t.name))],
    storageLocation: g.storageLocation,
    priceCents: g.personalNote?.priceCents ?? null,
    wishPriority: g.personalNote?.wishPriority ?? null,
    playCount: g._count.plays,
    lastPlayedAt: g.plays[0]?.playedAt ?? null,
    playedBefore: g.playedBefore,
    publisher: g.publisher,
    designer: g.designer,
    bggId: g.bggId,
    createdAt: g.createdAt,
    partedAt: g.partedAt,
  }));
}
