// GET /api/bgg/search?q=catan — proxy authentifié vers BGG.
//
// Le client n'appelle jamais BGG directement (pas de CORS, et on ne veut pas
// exposer notre source de données). Tout passe par ce handler.

import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { BggAuthError, searchGames } from "@/lib/bgg";
import { parseBggIdInput } from "@/lib/bgg-search-rank";
import { logger } from "@/lib/logger";
import { findGamesByBggIds } from "@/server/games";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const url = new URL(request.url);
  const q = url.searchParams.get("q")?.trim() ?? "";
  // Deux lettres minimum pour un nom, mais un numéro BGG peut n'avoir
  // qu'un chiffre.
  if (q.length < 2 && !parseBggIdInput(q)) {
    return NextResponse.json({ results: [] });
  }

  try {
    const found = await searchGames(q);
    // Les jeux déjà en base, pour le badge « Déjà dans ton grenier ». On
    // copie chaque résultat : ceux de searchGames vivent dans son cache.
    const existing = await findGamesByBggIds(found.map((r) => r.bggId));
    const results = found.map((r) => ({
      ...r,
      existing: existing.get(r.bggId) ?? null,
    }));
    return NextResponse.json({ results });
  } catch (err) {
    if (err instanceof BggAuthError) {
      return NextResponse.json(
        { error: err.message, kind: "auth" },
        { status: 503 },
      );
    }
    logger.error("/api/bgg/search", { err });
    return NextResponse.json(
      { error: "BGG indisponible. Réessaie dans quelques instants." },
      { status: 502 },
    );
  }
}
