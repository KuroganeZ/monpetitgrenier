// GET /api/export?format=csv|json — télécharge toute la collection
// (Paramètres → Données). Réservé au propriétaire connecté.
//
// Le fichier est servi en pièce jointe (Content-Disposition) : le lien
// « Exporter » de la page déclenche un téléchargement, pas une page.

import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { exportFileName, toCsv, toJson } from "@/lib/collection-export";
import { exportFormatSchema } from "@/lib/validation/export";
import { logger } from "@/lib/logger";
import { listGamesForExport } from "@/server/export";

const CONTENT_TYPES = {
  csv: "text/csv; charset=utf-8",
  json: "application/json; charset=utf-8",
} as const;

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Non authentifié" }, { status: 401 });
  }

  const format = exportFormatSchema.safeParse(
    new URL(request.url).searchParams.get("format"),
  );
  if (!format.success) {
    return NextResponse.json(
      { error: "Format inconnu : csv ou json." },
      { status: 400 },
    );
  }

  try {
    const games = await listGamesForExport();
    const now = new Date();
    const body =
      format.data === "csv" ? toCsv(games) : toJson(games, now);
    return new Response(body, {
      headers: {
        "Content-Type": CONTENT_TYPES[format.data],
        "Content-Disposition": `attachment; filename="${exportFileName(format.data, now)}"`,
        // Des données perso : jamais en cache.
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    logger.error("/api/export", { err });
    return NextResponse.json(
      { error: "Export impossible. Réessaie." },
      { status: 500 },
    );
  }
}
