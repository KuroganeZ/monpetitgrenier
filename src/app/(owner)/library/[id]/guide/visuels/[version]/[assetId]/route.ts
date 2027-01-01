import { auth } from "@/auth";
import { getRulesGuide } from "@/server/rules-guide";
import { learningVisualResponse, missingVisual, verifiedLearningVisualResponse } from "@/server/guide-learning-assets";

import {rawRulesQuarantined} from "@/server/griotte-raw-quarantine";
import {resolveSafeBaseLearning} from "@/server/griotte-safe-store";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string; version: string; assetId: string }> }) {
  const owner=(await auth())?.user?.id;if(!owner)return missingVisual();
  const { id, version, assetId } = await params;
  if(await rawRulesQuarantined(id)){
    const m=await resolveSafeBaseLearning(owner,id);
    const asset=m?.pack.version===version?m.assets.find(a=>a.assetId===assetId):null;
    return asset?verifiedLearningVisualResponse(id,version,assetId,asset):missingVisual();
  }
  return learningVisualResponse(id, await getRulesGuide(id), version, assetId);
}
