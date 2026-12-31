import { createHash } from "node:crypto";

// Exact parse of the authorized Root guide_get snapshot read on 30 December 2026.
// Canonical deep key ordering is independent of PostgreSQL jsonb key ordering.
// Source PDF is the owner's exact authorized La Loi de Root, VF 3 August 2023.
export const CONSULTATION_PIN = {
  bggId: 237182,
  guideId: "root",
  edition: "root-vf-2023",
  editionText: "La Loi de Root, version française du 3 août 2023",
  guideSha: "4788a2ad1ae809bdca3ec5875349b3f300a5f90047c2e6b646e7b9e46239e04e",
  sourceId: "loi-root",
  sourceTitle: "La Loi de Root",
  sourceSha: "3f39e38b241b794c1e19b44506efeb1ed1ec43a3a28d8de01ee517dc1220ac50",
  pages: 24,
  sourceBytes: 4045714,
} as const;

export function stableJson(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableJson);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map(key => [
      key, stableJson((value as Record<string, unknown>)[key]),
    ]));
  }
  return value;
}
export function canonicalGuideSha(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(stableJson(value))).digest("hex");
}
// Matches guide_get.version: exact ordered raw row {content,updatedAt}, not parsed or canonical guide.
export function rawGuideRevision(row: {content: unknown;updatedAt: Date}): string {
  return createHash("sha256").update(JSON.stringify({content:row.content,updatedAt:row.updatedAt})).digest("hex");
}

// Candidate corrected after editorial review. The previous deployed guide cannot pass this pin.
import { tranche, factions, eclipseTranche, eternalTranche } from "./consultation-policy";
export const CONSULTATION_REGISTRY = {
 arcs:{
  bggId:359871,guideId:"arcs",label:"Arcs",
  edition:"arcs-vf-2024-base",editionText:"Livret de base français d’août 2024 ; Les Confins Dévastés ; variante communautaire LARS V1.1.",
  guideSha:"0dcd8f6561460602919684e0a28398d39332cb4906f37f7cf0f79dbb90fc6f6e",
  sourceId:"livret-base",sourceTitle:"Arcs — Livret de règles",
  sourceSha:"8f6cac68f79bc1c0238e22d67f2d5f98237d1d8f066a4da970d8e5d88897f2c2",
  pages:24,sourceBytes:3520202,tranche:{},factions:{},total:19,
 },
 root:{...CONSULTATION_PIN,label:"Root",tranche,factions:{...factions},total:74},
 eclipse:{
  bggId:246900,guideId:"eclipse-second-dawn",label:"Eclipse : Second Dawn",
  edition:"eclipse-vf-base",editionText:"Second Dawn · VF · base",
  guideSha:"e57ed4800f44447a3219a91e3d16bb9393f1fe47326ff67e32ec1cabc6c93ecb",
  sourceId:"livret-vf",sourceTitle:"Eclipse Second Dawn — Livret de règles VF",
  sourceSha:"09a2ffd3847937d1b6ac7f3dcf507d8a06a9f6e15e1f3f3c822fbc48077c887a",
  pages:32,sourceBytes:15012563,tranche:eclipseTranche,factions:{},total:22,
 },
 eternal:{
  bggId:424981,guideId:"eternal-decks",label:"Eternal Decks",
  edition:"eternal-vf-a-debutant",editionText:"Pixie Games / Tricktakers Games, VF, livret 1 actuel et correctif de défaite du 18 novembre 2025.",
  guideSha:"1f14a9745af5da7849589be78cb5474bcc12a49c4103c9995d7ba6267060ce85",
  sourceId:"livret-fr",sourceTitle:"Eternal Decks — Livret 1 français, Pixie Games / Tricktakers Games",
  sourceSha:"6591a72ff008710b6136b70d1d311974ba1a16214ad1cbc311860b2a5d1869b6",
  pages:24,pdfPages:28,pdfPageOffset:2,sourceBytes:8711310,tranche:eternalTranche,factions:{},total:36,
  profile:"palier-a-debutant-coop-2-4",
 }
} as const;
export type ConsultationGame=keyof typeof CONSULTATION_REGISTRY;
export type ConsultationPin=typeof CONSULTATION_REGISTRY[ConsultationGame];
