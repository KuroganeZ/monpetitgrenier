import { z } from "zod";

export const consultationId = z.string().regex(/^[a-zA-Z0-9_-]{1,100}$/);
export const consultationVersion = z.string().regex(/^[a-f0-9]{64}$/);
export const consultationGameSchema = z.enum(["root","eclipse","eternal"]);
export const consultationEditionSchema = z.enum(["root-vf-2023","eclipse-vf-base","eternal-vf-a-debutant"]);
export const consultationDescriptorSchema = z.strictObject({
  gameId: consultationId, version: consultationVersion, edition: consultationEditionSchema,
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
const context = { descriptor: consultationDescriptorSchema, facts: consultationFactsSchema };
const cardId = z.string().regex(/^[a-z0-9-]{1,100}$/);
export const consultationRequestSchema = z.discriminatedUnion("op", [
  z.strictObject({ op: z.literal("descriptor"), game: consultationGameSchema.optional() }),
  z.strictObject({ op: z.literal("home"), ...context }),
  z.strictObject({ op: z.literal("theme"), id: cardId, ...context }),
  z.strictObject({ op: z.literal("article"), id: cardId, ...context }),
  z.strictObject({ op: z.literal("validate"), id: cardId, ...context }),
]);
export type ConsultationDescriptor = z.infer<typeof consultationDescriptorSchema>;
export type ConsultationFacts = z.infer<typeof consultationFactsSchema>;
export type ConsultationRequest = z.infer<typeof consultationRequestSchema>;

export const consultationManifestSchema = z.strictObject({
  ownerId: consultationId,
  gameId: consultationId,
  rulebookId: consultationId,
  edition: consultationEditionSchema,
  guideSha: consultationVersion,
  sourceSha: consultationVersion,
});

export const consultationOperatorSchema = z.union([consultationManifestSchema,z.strictObject({ownerId:consultationId,guides:z.array(consultationManifestSchema.omit({ownerId:true})).min(1).max(3)})]);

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
