export type GriotteMode = "apprendre" | "consulter" | "arbitrer" | "objectif" | "materiel";
export const modes = ["apprendre", "consulter", "arbitrer", "objectif", "materiel"] as const;
export function parseGriotteMode(value: unknown): GriotteMode | null {
  return typeof value === "string" && (modes as readonly string[]).includes(value) ? value as GriotteMode : null;
}
export function griotteGameHref(id: string, mode?: GriotteMode | null) {
  return `/griotte/jeu/${encodeURIComponent(id)}${mode ? `?mode=${mode}` : ""}`;
}
export function griotteArbiterHref(id: string, party?: string) {
  const params = new URLSearchParams({jeu: id});
  if (party) params.set("party", party);
  return `/griotte/arbitrer?${params}`;
}
export const unifiedGriotteEnabled = () => process.env.MPG_GRIOTTE_UNIFIED === "1";
