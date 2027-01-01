import "server-only";
import {eclipseReferenceEnabled,eclipseReferenceAtomicAuthority} from "./griotte-eclipse-reference";
import { readFile } from "node:fs/promises";
import { z } from "zod";
import { db } from "@/lib/db";
import { canonicalGuideSha, CONSULTATION_REGISTRY } from "@/lib/griotte/consultation-pin";
import { getRulesGuideWithConsultationRevision } from "@/server/rules-guide";
import { verifyRulebookForConsultation } from "@/server/rulebooks";
import { ECLIPSE_ATOMIC_VERSIONS } from "@/lib/griotte/eclipse-r47-private-rules";

// Private recipe authority, no default enablement. Off-party reads only.
// This is not a qualification of the consultation guide/other dossiers.
const id=z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/);
const sha=z.string().regex(/^[a-f0-9]{64}$/);
const manifestSchema=z.strictObject({ownerId:id,gameId:id,rulebookId:id,edition:z.literal("eclipse-vf-base"),guideSha:sha,sourceSha:sha,versions:z.array(z.enum(ECLIPSE_ATOMIC_VERSIONS)).length(ECLIPSE_ATOMIC_VERSIONS.length)});
const pin=CONSULTATION_REGISTRY.eclipse;
// R47E remains bound to its old exact candidate. R47I is allowed exclusively
// in a separately opted-in private transition recipe. This does not qualify
// the pending consultation pack or allow an arbitrary guide hash.
const previousPrivateCandidate="5802ff5048d22b22989b34c4ae82b6d3cd941c8bc907e555a23c7a6465aca266";
const nextPrivateCandidate="5ad8dea5d0ed7f503e64fc9ff57f7a6c9f0af238c08c3cb2e4efa8223ac5773e";
function privateCandidateAllowed(guideSha:string){
  return guideSha===previousPrivateCandidate||
    (guideSha===nextPrivateCandidate&&process.env.MPG_GRIOTTE_ECLIPSE_R47I_PRIVATE_TRANSITION==="1");
}

async function manifest(ownerId:string,gameId:string){
  if(process.env.MPG_GRIOTTE_ECLIPSE_ATOMIC_PRIVATE_RECIPE!=="1"||!ownerId||!gameId)return null;
  const expected=process.env.MPG_GRIOTTE_ECLIPSE_ATOMIC_AUTHORITY,path=process.env.MPG_GRIOTTE_ECLIPSE_ATOMIC_MANIFEST;
  if(!expected||!sha.safeParse(expected).success||!path)return null;
  try{
    const bytes=await readFile(/* turbopackIgnore: true */path);
    if(bytes.length>4096)return null;
    const r=manifestSchema.safeParse(JSON.parse(bytes.toString("utf8")));
    if(!r.success)return null;
    const m=r.data;
    if(m.ownerId!==ownerId||m.gameId!==gameId||!privateCandidateAllowed(m.guideSha)||m.sourceSha!==pin.sourceSha||new Set(m.versions).size!==ECLIPSE_ATOMIC_VERSIONS.length||canonicalGuideSha(m)!==expected)return null;
    return {m,expected};
  }catch{return null;}
}
export async function eclipseAtomicAuthority(ownerId:string,gameId:string):Promise<string|null>{
  if(eclipseReferenceEnabled())return eclipseReferenceAtomicAuthority(ownerId,gameId);
  const auth=await manifest(ownerId,gameId);if(!auth)return null;
  const {m,expected}=auth;
  const row=await db.game.findFirst({where:{id:gameId,bggId:pin.bggId,partedAt:null,parentGameId:null},select:{id:true}});
  if(!row||!await db.user.findUnique({where:{id:ownerId},select:{id:true}}))return null;
  const guide=await getRulesGuideWithConsultationRevision(gameId);
  if(!guide||guide.guide.jeu.id!==pin.guideId||guide.guide.jeu.editionConnue!==pin.editionText||guide.guide.formatVersion!=="3"||canonicalGuideSha(guide.guide)!==m.guideSha)return null;
  if(!await verifyRulebookForConsultation(gameId,m.rulebookId,m.sourceSha,pin.sourceBytes))return null;
  const current=await getRulesGuideWithConsultationRevision(gameId),again=await manifest(ownerId,gameId);
  if(!current||current.revision!==guide.revision||!again||again.expected!==expected)return null;
  return canonicalGuideSha({digest:expected,revision:current.revision});
}
