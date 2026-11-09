// GET /n/[shareCode]/livrets/[id] : un livret, pour les invités d'une soirée
// où son jeu est proposé. Même autorisation que leur fiche du jeu : le lien
// de la soirée. Le lien public /aide/… n'y donne pas accès : ces livrets
// sont protégés par le droit d'auteur.

import { checkRateLimit } from "@/lib/rate-limit";
import { getRulebookFileForGuest, rulebookResponse } from "@/server/rulebooks";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ shareCode: string; id: string }> },
): Promise<Response> {
  const { shareCode, id } = await params;
  const rl = checkRateLimit(`livret:${shareCode}`, {
    limit: 60,
    windowMs: 60_000,
  });
  if (!rl.allowed) return new Response("Trop de requêtes", { status: 429 });

  const file = await getRulebookFileForGuest(id, shareCode);
  if (!file) return new Response("Livret introuvable", { status: 404 });
  return rulebookResponse(file);
}
