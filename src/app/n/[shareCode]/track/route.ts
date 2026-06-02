// POST /n/[shareCode]/track — incrémente le compteur d'ouvertures du lien.
//
// Déclenché UNE fois au montage par <ViewTracker> (composant client dans
// le layout invité). Séparé du rendu de la page exprès : le LivePoller
// fait un router.refresh() toutes les 8 s, qui ré-exécuterait un comptage
// placé dans le Server Component et gonflerait le compteur.

import { trackNightView } from "@/server/nights";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ shareCode: string }> },
) {
  const { shareCode } = await params;
  // trackNightView est best-effort (silent fail interne) : on répond
  // toujours 204, même si la soirée n'existe pas (rien de sensible ici).
  await trackNightView(shareCode);
  return new Response(null, { status: 204 });
}
