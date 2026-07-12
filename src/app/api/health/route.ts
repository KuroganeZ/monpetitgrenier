// GET /api/health — sonde de santé applicative.
//
// Vérifie que l'app répond ET que la base est joignable (SELECT 1). Utilisé
// par le healthcheck Docker (cf. docker-compose.yml) et exploitable par un
// monitoring externe (UptimeKuma, etc.).
//
// Réponses :
//   200 { status: "ok" }    → app + DB OK
//   503 { status: "error" } → DB injoignable
//
// `force-dynamic` : on ne veut jamais de réponse mise en cache ni
// d'évaluation au build (où DATABASE_URL est factice).

import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getRecentErrorCount, logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

export async function GET() {
  // errorsLastHour : erreurs loggées par ce process dans la dernière heure
  // (compteur mémoire) — visibilité minimale sans stack de monitoring.
  // Consultable à l'œil ou par un moniteur externe (UptimeKuma keyword).
  try {
    await db.$queryRaw`SELECT 1`;
    return NextResponse.json({
      status: "ok",
      errorsLastHour: getRecentErrorCount(),
    });
  } catch (err) {
    logger.error("health-check", { err });
    return NextResponse.json(
      { status: "error", errorsLastHour: getRecentErrorCount() },
      { status: 503 },
    );
  }
}
