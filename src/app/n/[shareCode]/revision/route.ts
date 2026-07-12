// GET /n/[shareCode]/revision — empreinte légère de l'état de la soirée.
//
// Interrogé par le LivePoller toutes les N secondes. Le client ne déclenche
// un refresh complet de la page que si `rev` a changé depuis sa dernière
// lecture → on évite le re-render coûteux quand rien ne bouge (cas nominal).
//
// 404 si la soirée n'existe pas. force-dynamic : jamais de cache.

import { NextResponse } from "next/server";
import { getNightRevision } from "@/server/nights";
import { checkRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ shareCode: string }> },
) {
  const { shareCode } = await params;

  // Anti-hammering (par shareCode, sans IP — RGPD). Large : le polling
  // légitime fait ~8 req/min par invité ; 240/min couvre une grosse
  // tablée. Un 429 est ignoré par le LivePoller (retente au tick suivant).
  const rl = checkRateLimit(`revision:${shareCode}`, {
    limit: 240,
    windowMs: 60_000,
  });
  if (!rl.allowed) {
    return NextResponse.json({ error: "rate-limited" }, { status: 429 });
  }

  const rev = await getNightRevision(shareCode);
  if (rev === null) {
    return NextResponse.json({ error: "not-found" }, { status: 404 });
  }
  return NextResponse.json({ rev });
}
