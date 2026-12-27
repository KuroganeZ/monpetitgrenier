import { checkRateLimit } from "@/lib/rate-limit";
import { selectedEtapes, shareScope } from "@/lib/rules-guide/premiere-partie";
import { getGuideByGuestCode } from "@/server/guide-share";
import { learningVisualResponse, missingVisual } from "@/server/guide-learning-assets";

export async function GET(_request: Request, { params }: { params: Promise<{ code: string; version: string; assetId: string }> }) {
  const { code, version, assetId } = await params;
  if (!checkRateLimit(`guide-visual-share:${code}`, { limit: 500, windowMs: 60_000 }).allowed) return missingVisual();
  const stored = await getGuideByGuestCode(code);
  const scope = stored && shareScope(stored.guide);
  if (!stored || !scope || selectedEtapes(scope, stored.etapes).length === 0) return missingVisual();
  return learningVisualResponse(stored.gameId, stored, version, assetId);
}
