import { checkRateLimit } from "@/lib/rate-limit";
import { getRulesGuideForGuest } from "@/server/rules-guide";
import { learningVisualResponse, missingVisual } from "@/server/guide-learning-assets";

export async function GET(_request: Request, { params }: { params: Promise<{ shareCode: string; gameId: string; version: string; assetId: string }> }) {
  const { shareCode, gameId, version, assetId } = await params;
  if (!checkRateLimit(`guide-visual-night:${shareCode}`, { limit: 500, windowMs: 60_000 }).allowed) return missingVisual();
  return learningVisualResponse(gameId, await getRulesGuideForGuest(shareCode, gameId), version, assetId);
}
