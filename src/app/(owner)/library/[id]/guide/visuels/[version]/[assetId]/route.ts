import { auth } from "@/auth";
import { getRulesGuide } from "@/server/rules-guide";
import { learningVisualResponse, missingVisual } from "@/server/guide-learning-assets";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string; version: string; assetId: string }> }) {
  if (!(await auth())?.user?.id) return missingVisual();
  const { id, version, assetId } = await params;
  return learningVisualResponse(id, await getRulesGuide(id), version, assetId);
}
