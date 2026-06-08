// GET /n/[shareCode]/revision — empreinte légère de l'état de la soirée.
//
// Interrogé par le LivePoller toutes les N secondes. Le client ne déclenche
// un refresh complet de la page que si `rev` a changé depuis sa dernière
// lecture → on évite le re-render coûteux quand rien ne bouge (cas nominal).
//
// 404 si la soirée n'existe pas. force-dynamic : jamais de cache.

import { NextResponse } from "next/server";
import { getNightRevision } from "@/server/nights";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ shareCode: string }> },
) {
  const { shareCode } = await params;
  const rev = await getNightRevision(shareCode);
  if (rev === null) {
    return NextResponse.json({ error: "not-found" }, { status: 404 });
  }
  return NextResponse.json({ rev });
}
