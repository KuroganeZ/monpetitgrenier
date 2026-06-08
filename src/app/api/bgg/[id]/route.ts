// GET /api/bgg/[id] — détails complets d'un jeu BGG (proxy authentifié).

import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { BggAuthError, getGameDetails } from "@/lib/bgg";
import { logger } from "@/lib/logger";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const { id } = await params;
  const bggId = Number(id);
  if (!Number.isInteger(bggId) || bggId <= 0) {
    return NextResponse.json({ error: "ID BGG invalide" }, { status: 400 });
  }

  try {
    const details = await getGameDetails(bggId);
    if (!details) {
      return NextResponse.json({ error: "Jeu introuvable" }, { status: 404 });
    }
    return NextResponse.json({ details });
  } catch (err) {
    if (err instanceof BggAuthError) {
      return NextResponse.json(
        { error: err.message, kind: "auth" },
        { status: 503 },
      );
    }
    logger.error("/api/bgg/[id]", { err });
    return NextResponse.json(
      { error: "BGG indisponible. Réessaie dans quelques instants." },
      { status: 502 },
    );
  }
}
