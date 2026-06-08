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
import { logger } from "@/lib/logger";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await db.$queryRaw`SELECT 1`;
    return NextResponse.json({ status: "ok" });
  } catch (err) {
    logger.error("health-check", { err });
    return NextResponse.json({ status: "error" }, { status: 503 });
  }
}
