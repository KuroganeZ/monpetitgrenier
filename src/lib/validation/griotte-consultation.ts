import { z } from "zod";
import type { Value } from "@/lib/griotte/consultation-policy";

export const consultationId = z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/);
export const consultationVersion = z.string().regex(/^[a-f0-9]{64}$/);
export const consultationGameSchema = z.enum(["root","eclipse","eternal","arcs"]);
export const consultationEditionSchema = z.enum(["root-vf-2023","eclipse-vf-base","eternal-vf-a-debutant","arcs-vf-2024-base"]);
export const consultationDescriptorSchema = z.strictObject({
  gameId: consultationId, version: consultationVersion, edition: consultationEditionSchema, packSha:consultationVersion.optional(),
});
export const consultationFactsSchema = z.strictObject({
  profil: z.union([z.boolean(), z.literal("unknown")]).optional(),
  "module:riviere": z.union([z.boolean(), z.literal("unknown")]).optional(),
  "faction:marquise": z.union([z.boolean(), z.literal("unknown")]).optional(),
  "faction:canopee": z.union([z.boolean(), z.literal("unknown")]).optional(),
  "faction:culte": z.union([z.boolean(), z.literal("unknown")]).optional(),
  joueurs: z.union([z.number().int().min(2).max(6), z.literal("unknown")]).optional(),
  mode: z.enum(["standard", "alternate", "unknown"]).optional(),
  palier: z.string().regex(/^[a-z0-9-]{1,30}$/).optional(),
});
// New wire fields are accepted only on a descriptor carrying a pack digest;
 // the server then validates the closed vocabulary of that verified pack.
const qualifiedWireRecord=z.record(z.string().regex(/^(?:profil|joueurs|mode|palier|setup-method|(?:module|faction|card):[a-z0-9][a-z0-9-]{0,99})$/),
  z.union([z.boolean(),z.number().int().min(-100).max(1000),z.string().regex(/^[a-z0-9-]{1,100}$/)]));
export const qualificationFactsWireSchema=z.preprocess(raw=>{
  if(!raw||typeof raw!=="object"||Array.isArray(raw)||Object.keys(raw).some(k=>["__proto__","prototype","constructor"].includes(k)))return null;
  return raw;
},qualifiedWireRecord);
const context = { descriptor: consultationDescriptorSchema, facts: qualificationFactsWireSchema };
const cardId = z.string().regex(/^[a-z0-9-]{1,100}$/);
export const consultationRequestSchema = z.discriminatedUnion("op", [
  z.strictObject({ op: z.literal("descriptor"), game: consultationGameSchema.optional() }),
  z.strictObject({ op: z.literal("home"), ...context }),
  z.strictObject({ op: z.literal("theme"), id: cardId, ...context }),
  z.strictObject({ op: z.literal("article"), id: cardId, ...context }),
  z.strictObject({ op: z.literal("validate"), id: cardId, ...context }),
]).superRefine((request,ctx)=>{
  if(request.op!=="descriptor"&&(!request.descriptor.packSha&&(request.descriptor.edition==="arcs-vf-2024-base"||!consultationFactsSchema.safeParse(request.facts).success)||Object.keys(request.facts).length>100))
    ctx.addIssue({code:"custom",message:"Contexte non déclaré."});
});
export type ConsultationDescriptor = z.infer<typeof consultationDescriptorSchema>;
export type ConsultationFacts = Record<string,Value>;
export const parseConsultationFacts=(descriptor:ConsultationDescriptor,raw:unknown)=>
  descriptor.packSha?qualificationFactsWireSchema.safeParse(raw):consultationFactsSchema.safeParse(raw);
export type ConsultationRequest = z.infer<typeof consultationRequestSchema>;

export const consultationManifestSchema = z.strictObject({
  ownerId: consultationId,
  gameId: consultationId,
  rulebookId: consultationId,
  edition: consultationEditionSchema,
  guideSha: consultationVersion,
  sourceSha: consultationVersion,
  qualification:z.strictObject({
    packFile:z.string().regex(/^[a-z0-9][a-z0-9-]{0,80}\.json$/),packSha:consultationVersion,
    legacyCompatibilitySha:consultationVersion.optional(),
  }).optional(),
});

export const consultationOperatorSchema = z.union([consultationManifestSchema,z.strictObject({ownerId:consultationId,guides:z.array(consultationManifestSchema.omit({ownerId:true})).min(1).max(4)})]);

// The envelope and every entry still require strict validation. Collision handling is local
// to the requested entry: never pick one among candidates and never expose either side of
// a duplicated edition/game/book. A genuinely unrelated third profile remains available.
export function selectConsultationManifestEntry(
  manifest: z.infer<typeof consultationOperatorSchema>,
  edition: z.infer<typeof consultationEditionSchema>,
): z.infer<typeof consultationManifestSchema>|null {
  const entries="guides" in manifest?manifest.guides:[manifest];
  const matches=entries.filter(entry=>entry.edition===edition);
  if(matches.length!==1)return null;
  const selected=matches[0];
  if(entries.some(entry=>entry!==selected&&(
    entry.edition===selected.edition||
    entry.gameId===selected.gameId||
    entry.rulebookId===selected.rulebookId
  )))return null;
  return {...selected,ownerId:manifest.ownerId};
}
