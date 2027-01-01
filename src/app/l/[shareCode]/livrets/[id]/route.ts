// GET /l/[shareCode]/livrets/[id] : un livret, pour un ami à qui l'on a
// partagé la ludothèque. Même autorisation que sa fiche du jeu : le lien
// de la ludothèque, tant qu'il est ouvert.

import { checkRateLimit } from "@/lib/rate-limit";
import {
  getRulebookFileForLibraryShare,
  rulebookResponse,
} from "@/server/rulebooks";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ shareCode: string; id: string }> },
): Promise<Response> {
  const { shareCode, id } = await params;
  const rl = checkRateLimit(`ludo-livret:${shareCode}`, { limit: 60, windowMs: 60_000 });
  if (!rl.allowed) return new Response("Trop de requêtes", { status: 429 });

  const file = await getRulebookFileForLibraryShare(id, shareCode);
  if (!file) return new Response("Livret introuvable", { status: 404, headers:{"Cache-Control":"private, no-store"} });
  return rulebookResponse(file);
}
