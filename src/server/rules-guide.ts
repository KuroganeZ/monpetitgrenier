// Accès serveur aux guides des règles (RulesGuide). Seul module autorisé à
// toucher Prisma pour cette entité.
//
// La DB est la seule source de vérité, et un
// contenu stocké qui ne valide plus le schéma est traité comme absent MAIS
// loggé — jamais remplacé silencieusement.

import "server-only";
import type { Prisma } from "@prisma/client";
import { isDeepStrictEqual } from "node:util";
import { db } from "@/lib/db";
import { resolveLibraryAccess } from "@/server/library-share";
import { griotteSearchHits } from "@/lib/griotte/unified-search";
import { rawRulesQuarantined, quarantinedRawContent, rawRulesFamilyProtected, rawRulesFamilyRowProtected } from "./griotte-raw-quarantine";
import { logger } from "@/lib/logger";
import type { GuideLearning } from "@/lib/validation/guide-learning";
import {
  rulesGuideSchema,
  workspaceGuestGuide,
  type GuideStatut,
  type RulesGuide,
} from "@/lib/validation/rules-guide";

export type StoredRulesGuide = { guide: RulesGuide; updatedAt: Date };

export function parseStoredGuide(
  gameId: string,
  row: { content: Prisma.JsonValue; updatedAt: Date },
): StoredRulesGuide | null {
  const parsed = rulesGuideSchema.safeParse(row.content);
  if (!parsed.success) {
    logger.error("rules-guide-invalid-content", {
      gameId,
      issues: parsed.error.issues.slice(0, 3),
    });
    return null;
  }
  return { guide: parsed.data, updatedAt: row.updatedAt };
}

/** Guide d'un jeu (propriétaire), ou null si absent / invalide. */
export async function getRulesGuide(gameId: string): Promise<StoredRulesGuide | null> {
  if(await rawRulesQuarantined(gameId))return null;
  const row = await db.rulesGuide.findUnique({
    where: { gameId },
    select: { content: true, updatedAt: true },
  });
  return row&&!quarantinedRawContent(row.content) ? parseStoredGuide(gameId, row) : null;
}

/**
 * Guide d'un jeu pour un INVITÉ de soirée. Même règle d'accès que la fiche
 * invité (getGameForGuest) : le jeu doit être proposé à la soirée de ce
 * shareCode. La règle est dans le `where`,
 * pas dans un filtre d'affichage.
 */
export async function getRulesGuideForGuest(
  shareCode: string,
  gameId: string,
): Promise<(StoredRulesGuide & { gameName: string }) | null> {
  const row = await db.rulesGuide.findFirst({
    where: {
      gameId,
      game: { nightGames: { some: { night: { shareCode } } } },
    },
    select: { content: true, updatedAt: true, game: { select: { name: true } } },
  });
  if (!row||quarantinedRawContent(row.content)||await rawRulesQuarantined(gameId)) return null;
  const stored = parseStoredGuide(gameId, row);
  return stored ? { ...stored, gameName: row.game.name } : null;
}

/**
 * Guide d'un jeu pour un AMI qui a le lien de la ludothèque partagée. Même
 * règle d'accès que la fiche partagée (getGameForLibraryShare) : le lien
 * doit être valide, le jeu pas cédé. Lien révoqué : null.
 */
export async function getRulesGuideForLibraryShare(
  shareCode: string,
  gameId: string,
): Promise<(StoredRulesGuide & { gameName: string }) | null> {
  const access = await resolveLibraryAccess(shareCode);
  if (!access) return null;
  // Ne jamais lever la quarantaine Arcs, même sans le drapeau historique.
  if (access.workspace && await rawRulesFamilyProtected(gameId)) return null;
  const row = await db.rulesGuide.findFirst({
    where: { gameId, game: { partedAt: null } },
    select: { content: true, updatedAt: true, game: { select: { name: true } } },
  });
  if (!row||quarantinedRawContent(row.content)||await rawRulesQuarantined(gameId)) return null;
  const stored = parseStoredGuide(gameId, row);
  if (!stored) return null;
  if (!access.workspace) return { ...stored, gameName: row.game.name };
  const projected = workspaceGuestGuide(stored.guide);
  const current = await resolveLibraryAccess(shareCode);
  if (!current?.workspace || current.ownerId !== access.ownerId) return null;
  return projected ? { guide: projected, updatedAt: stored.updatedAt, gameName: row.game.name } : null;
}

/** Catalogue invité; aucune source privée, session ou état de partie. */
export async function listWorkspaceGuestGuides(code: string, query: string) {
  const access = await resolveLibraryAccess(code);
  if (!access?.workspace) return null;
  const rows = await db.rulesGuide.findMany({
    where: { game: { partedAt: null } }, orderBy: { game: { name: "asc" } },
    select: { gameId: true, content: true, updatedAt: true, game: { select: {
      name: true, slug: true, bggId: true, imageUrl: true, thumbnailUrl: true,
      parentGame: { select: { name: true, slug: true, bggId: true, rulesGuide: { select: { content: true } } } },
    } } },
  });
  const key = (value: string) => value.toLocaleLowerCase("fr").normalize("NFD").replace(/\p{M}/gu, "");
  const guides = rows.flatMap(row => {
    if (rawRulesFamilyRowProtected({ ...row.game, rulesGuide: { content: row.content } })) return [];
    const stored = parseStoredGuide(row.gameId, row);
    const projected = stored && workspaceGuestGuide(stored.guide);
    if (!projected) return [];
    const hits = query ? griotteSearchHits(projected, query, 3) : [];
    if (query && !key(row.game.name).includes(key(query)) && hits.length === 0) return [];
    return [{ id: row.gameId, name: row.game.name, imageUrl: row.game.imageUrl, thumbnailUrl: row.game.thumbnailUrl,
      learning: Boolean(projected.apprentissageV1), updatedAt: row.updatedAt.toISOString(), hits: hits.map(hit => hit.title) }];
  });
  const current = await resolveLibraryAccess(code);
  return current?.workspace && current.ownerId === access.ownerId ? guides : null;
}

/** Messages métier transmissibles à l'import UI et MCP, sans exposer
 * d'erreurs internes de DB. */
export class RulesGuideLearningConflict extends Error {}
export const normalizedGuideIdentity = (value: string) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^\p{Letter}\p{Number}]/gu, "");

/** Réimporte le guide canonique sans modifier le supplément privé.
 * L'attachement / remplacement est réservé au CLI à manifeste vérifié.
 * Une édition incompatible nécessite un détachement explicitement confirmé. */
export async function saveRulesGuide(gameId: string, guide: RulesGuide, client: Prisma.TransactionClient = db): Promise<void> {
  if(quarantinedRawContent(guide)||await rawRulesQuarantined(gameId,client))throw new RulesGuideLearningConflict("Guide temporairement protégé.");
  const prior = await client.rulesGuide.findUnique({ where: { gameId }, select: { content: true, updatedAt: true } });
  const raw = prior?.content;
  const hasPack = raw !== null && typeof raw === "object" && !Array.isArray(raw) && Object.hasOwn(raw, "apprentissageV1");
  const existing = hasPack && prior ? parseStoredGuide(gameId, prior)?.guide : null;
  if (hasPack && !existing?.apprentissageV1) throw new RulesGuideLearningConflict("Parcours privé existant illisible. Vérifier la sauvegarde avant de réimporter.");
  if (guide.apprentissageV1 && (!existing?.apprentissageV1 || !isDeepStrictEqual(guide.apprentissageV1, existing.apprentissageV1))) {
    throw new RulesGuideLearningConflict("Le parcours pédagogique privé ne peut être importé ou modifié que par le CLI avec manifeste vérifié.");
  }
  if (existing?.apprentissageV1 &&
      (normalizedGuideIdentity(guide.jeu.nom) !== normalizedGuideIdentity(existing.jeu.nom) ||
       normalizedGuideIdentity(guide.jeu.editionConnue ?? "") !== normalizedGuideIdentity(existing.jeu.editionConnue ?? ""))) {
    throw new RulesGuideLearningConflict("Jeu ou édition différent du parcours installé. Détacher explicitement le parcours privé avant cette réimportation.");
  }
  const content = (existing?.apprentissageV1 ? { ...guide, apprentissageV1: existing.apprentissageV1 } : guide) as unknown as Prisma.InputJsonValue;
  if (prior) {
    // Révision vérifiée : un import CLI concurrent ne doit jamais être écrasé.
    const updated = await client.rulesGuide.updateMany({ where: { gameId, updatedAt: prior.updatedAt }, data: { content } });
    if (updated.count !== 1) throw new RulesGuideLearningConflict("Le guide a changé pendant l'enregistrement. Relire le guide et réessayer.");
  } else {
    await client.rulesGuide.create({ data: { gameId, content } });
  }
}

/**
 * Change le statut d'un guide existant (brouillon ↔ validé) sans toucher
 * au reste du contenu. false si le jeu n'a pas de guide lisible.
 */
export async function setRulesGuideStatut(
  gameId: string,
  statut: GuideStatut,
): Promise<boolean> {
  const stored = await getRulesGuide(gameId);
  if (!stored) return false;
  await saveRulesGuide(gameId, { ...stored.guide, statut });
  return true;
}

/** Attache uniquement le supplément pédagogique, sans réécrire les
 * fiches ni perdre les champs libres du vrai guide. Conflit = aucun changement. */
export async function attachGuideLearning(gameId: string, expected: Date, pack: GuideLearning): Promise<void> {
  const row = await db.rulesGuide.findUnique({ where: { gameId }, select: { content: true, updatedAt: true } });
  if (!row || row.updatedAt.getTime() !== expected.getTime() || !row.content || typeof row.content !== "object" || Array.isArray(row.content))
    throw new Error("Le guide a changé pendant l'import.");
  const content = { ...row.content, apprentissageV1: pack };
  rulesGuideSchema.parse(content);
  const updated = await db.rulesGuide.updateMany({
    where: { gameId, updatedAt: expected },
    data: { content: content as Prisma.InputJsonValue },
  });
  if (updated.count !== 1) throw new Error("Le guide a changé pendant l'import.");
}

/** Détachement explicite par le CLI, sans suppression de fichier ni réécriture
 * des autres champs. Un appel concurrent est refusé. */
export async function detachGuideLearning(gameId: string, expected: Date): Promise<void> {
  const row = await db.rulesGuide.findUnique({ where: { gameId }, select: { content: true, updatedAt: true } });
  if (!row || row.updatedAt.getTime() !== expected.getTime() || !row.content || typeof row.content !== "object" || Array.isArray(row.content) || !Object.hasOwn(row.content, "apprentissageV1"))
    throw new Error("Le guide ou le parcours a changé pendant le détachement.");
  const content = { ...row.content };
  delete content.apprentissageV1;
  rulesGuideSchema.parse(content);
  const updated = await db.rulesGuide.updateMany({ where: { gameId, updatedAt: expected }, data: { content: content as Prisma.InputJsonValue } });
  if (updated.count !== 1) throw new Error("Le guide a changé pendant le détachement.");
}

export async function deleteRulesGuide(gameId: string): Promise<void> {
  if(await rawRulesQuarantined(gameId))throw new RulesGuideLearningConflict("Guide temporairement protégé.");
  await db.rulesGuide.deleteMany({ where: { gameId } });
}

/**
 * Les jeux dont le guide a une feuille de score (`jeu.decompte`), pour le
 * badge « Guide » de l'écran « Une partie ». Une seule requête, et légère :
 * Postgres regarde le champ dans le JSONB au lieu de renvoyer chaque guide
 * entier pour le valider. La contrepartie : un guide devenu invalide mais
 * qui garde son décompte a quand même son badge — la feuille, elle, ne
 * s'affichera pas (getRulesGuide le traite comme absent, et le logge).
 */
export async function listGameIdsWithScoreSheet(): Promise<Set<string>> {
  const rows = await db.$queryRaw<{ gameId: string }[]>`
    SELECT "gameId" FROM "RulesGuide"
    WHERE jsonb_typeof("content"->'jeu'->'decompte') = 'array'
      AND jsonb_array_length("content"->'jeu'->'decompte') > 0
  `;
  return new Set(rows.map((r) => r.gameId));
}

/** Catalogue propriétaire : uniquement les boîtes conservées et les guides
 * toujours lisibles par le schéma. L'ordre est la date de mise à jour, pas
 * une prétendue date de consultation. Aucun contenu de règles au client. */
export async function listOwnerGuideCatalog() {
  const rows = await db.rulesGuide.findMany({
    where: { game: { partedAt: null } },
    orderBy: [{ updatedAt: "desc" }, { gameId: "asc" }],
    select: {
      gameId: true, content: true, updatedAt: true,
      game: { select: { name: true, imageUrl: true, thumbnailUrl: true } },
    },
  });
  return rows.flatMap(row => {
    const stored = parseStoredGuide(row.gameId, row);
    return stored ? [{
      id: row.gameId, ...row.game,
      updatedAt: stored.updatedAt.toISOString(),
    }] : [];
  });
}

/** Root consultation: same raw row and revision algorithm as MCP guide_get.
 * The parsed guide is used only on the server for content qualification. */
export async function getRulesGuideWithConsultationRevision(gameId: string) {
  const { rawGuideRevision } = await import("@/lib/griotte/consultation-pin");
  const row = await db.rulesGuide.findUnique({ where: { gameId }, select: { content: true, updatedAt: true } });
  if (!row) return null;
  const stored = parseStoredGuide(gameId, row);
  return stored ? { ...stored, revision: rawGuideRevision(row) } : null;
}


/** R53 private multi-guide operator: these helpers are deliberately transaction-
 * scoped. The caller verifies the exact staged batch and immutable assets before
 * allowing any mutation. Ordinary web/MCP saves still use saveRulesGuide. */
export async function readR53GuideRow(client:Prisma.TransactionClient,gameId:string) {
  const row=await client.rulesGuide.findUnique({where:{gameId},select:{
    id:true,gameId:true,content:true,updatedAt:true,guestShareCode:true,guestEtapes:true,
  }});
  if(!row)return null;
  const {rawGuideRevision}=await import("@/lib/griotte/consultation-pin");
  return {...row,updatedAt:row.updatedAt.toISOString(),revision:rawGuideRevision(row)};
}
export type R53GuideRow=NonNullable<Awaited<ReturnType<typeof readR53GuideRow>>>;
export async function installR53Guide(client:Prisma.TransactionClient,gameId:string,
    expected:R53GuideRow|null,candidate:RulesGuide) {
  if(process.env.MPG_R53_PRODUCTION_OPERATOR!=="1"||!candidate.apprentissageV1||
     quarantinedRawContent(candidate)||await rawRulesQuarantined(gameId,client))throw Error("R53 guide installation refused.");
  const {canonicalGuideSha}=await import("@/lib/griotte/consultation-pin");
  const {assertGuestStepsPreserved}=await import("@/lib/griotte/catalogue-production-plan");
  const current=await readR53GuideRow(client,gameId);
  if(canonicalGuideSha(current)!==canonicalGuideSha(expected))throw Error("R53 guide row changed.");
  if(current){
    const checked=parseStoredGuide(gameId,{content:current.content,updatedAt:new Date(current.updatedAt)});
    if(!checked||checked.guide.apprentissageV1)throw Error("R53 cannot replace an invalid or existing learning guide.");
    assertGuestStepsPreserved(current.guestShareCode,current.guestEtapes,candidate);
    const changed=await client.rulesGuide.updateMany({where:{id:current.id,gameId,updatedAt:new Date(current.updatedAt)},data:{
      content:candidate as unknown as Prisma.InputJsonValue,
    }});
    if(changed.count!==1)throw Error("R53 guide write conflict.");
  }else{
    await client.rulesGuide.create({data:{gameId,content:candidate as unknown as Prisma.InputJsonValue}});
  }
}
/** Restore the exact previous row only after the caller CAS-checks the complete
 * post-install state. Never change any guest code/steps during rollback. */
export async function restoreR53Guide(client:Prisma.TransactionClient,gameId:string,
    before:R53GuideRow|null,after:R53GuideRow) {
  if(process.env.MPG_R53_PRODUCTION_OPERATOR!=="1")throw Error("R53 rollback not authorized.");
  const {canonicalGuideSha}=await import("@/lib/griotte/consultation-pin");
  const current=await readR53GuideRow(client,gameId);
  if(canonicalGuideSha(current)!==canonicalGuideSha(after))throw Error("R53 rollback guide changed.");
  if(before){
    if(before.id!==after.id||before.guestShareCode!==after.guestShareCode||
      canonicalGuideSha(before.guestEtapes)!==canonicalGuideSha(after.guestEtapes))throw Error("R53 guest identity changed.");
    const result=await client.rulesGuide.updateMany({where:{id:after.id,gameId,updatedAt:new Date(after.updatedAt)},data:{
      content:before.content as unknown as Prisma.InputJsonValue,updatedAt:new Date(before.updatedAt),
    }});
    if(result.count!==1)throw Error("R53 guide restoration conflict.");
  }else{
    if(after.guestShareCode!==null||after.guestEtapes.length)throw Error("R53 cannot remove a shared guide.");
    const result=await client.rulesGuide.deleteMany({where:{id:after.id,gameId,updatedAt:new Date(after.updatedAt)}});
    if(result.count!==1)throw Error("R53 created guide removal conflict.");
  }
}

/** R54 only: apply a reviewed rule delta to an existing R53 row. Never insert,
 * replace learning, alter share codes, or remove a guide. */
export async function updateR54Guide(client:Prisma.TransactionClient,expected:R53GuideRow,candidate:RulesGuide,reviewed:import("@/lib/griotte/catalogue-qualification-plan").R54Delta){
  if(process.env.MPG_R54_QUALIFICATION_OPERATOR!=="1"||process.env.MPG_GRIOTTE_CATALOGUE_AUTHORITY==="1"||quarantinedRawContent(candidate)||await rawRulesQuarantined(expected.gameId,client))throw Error("R54 guide update refused.");
  const {canonicalGuideSha}=await import("@/lib/griotte/consultation-pin");
  const {assertR54Delta}=await import("@/lib/griotte/catalogue-qualification-plan");
  const current=await readR53GuideRow(client,expected.gameId);
  if(!current||canonicalGuideSha(current)!==canonicalGuideSha(expected))throw Error("R54 guide row changed.");
  const before=parseStoredGuide(current.gameId,{content:current.content,updatedAt:new Date(current.updatedAt)});
  if(!before)throw Error("R54 existing guide invalid.");
  assertR54Delta(before.guide,candidate,reviewed);
  if(canonicalGuideSha(before.guide)===canonicalGuideSha(candidate))return;
  const changed=await client.rulesGuide.updateMany({where:{id:current.id,gameId:current.gameId,updatedAt:new Date(current.updatedAt)},data:{content:candidate as unknown as Prisma.InputJsonValue}});
  if(changed.count!==1)throw Error("R54 guide write conflict.");
}
export async function restoreR54Guide(client:Prisma.TransactionClient,before:R53GuideRow,after:R53GuideRow){
  if(process.env.MPG_R54_QUALIFICATION_OPERATOR!=="1"||process.env.MPG_GRIOTTE_CATALOGUE_AUTHORITY==="1"||before.id!==after.id||before.gameId!==after.gameId||before.guestShareCode!==after.guestShareCode)throw Error("R54 rollback refused.");
  const {canonicalGuideSha}=await import("@/lib/griotte/consultation-pin");
  const current=await readR53GuideRow(client,before.gameId);
  if(!current||canonicalGuideSha(current)!==canonicalGuideSha(after)||canonicalGuideSha(before.guestEtapes)!==canonicalGuideSha(after.guestEtapes))throw Error("R54 guide rollback conflict.");
  if(canonicalGuideSha(before)===canonicalGuideSha(after))return;
  const result=await client.rulesGuide.updateMany({where:{id:after.id,gameId:after.gameId,updatedAt:new Date(after.updatedAt)},data:{content:before.content as unknown as Prisma.InputJsonValue,updatedAt:new Date(before.updatedAt)}});
  if(result.count!==1)throw Error("R54 guide rollback write conflict.");
}

/** Separate R54 learning-only amendment. The rules qualification operator cannot
 * invoke this write flag and vice versa. */
export async function updateR54LearningGuide(client:Prisma.TransactionClient,expected:R53GuideRow,candidate:RulesGuide,amendment:import("@/lib/griotte/catalogue-learning-amendment-plan").R54LearningAmendment){
  if(process.env.MPG_R54_LEARNING_OPERATOR!=="1"||process.env.MPG_R54_QUALIFICATION_OPERATOR!==undefined||process.env.MPG_GRIOTTE_CATALOGUE_AUTHORITY==="1"||quarantinedRawContent(candidate)||await rawRulesQuarantined(expected.gameId,client))throw Error("R54 learning update refused.");
  const {canonicalGuideSha}=await import("@/lib/griotte/consultation-pin");
  const {assertLearningGuideOnly}=await import("@/lib/griotte/catalogue-learning-amendment-plan");
  const current=await readR53GuideRow(client,expected.gameId);
  if(!current||canonicalGuideSha(current)!==canonicalGuideSha(expected))throw Error("R54 learning guide row changed.");
  const before=parseStoredGuide(current.gameId,{content:current.content,updatedAt:new Date(current.updatedAt)});
  if(!before)throw Error("R54 learning existing guide invalid.");
  assertLearningGuideOnly(before.guide,candidate,amendment);
  const changed=await client.rulesGuide.updateMany({where:{id:current.id,gameId:current.gameId,updatedAt:new Date(current.updatedAt)},data:{content:candidate as unknown as Prisma.InputJsonValue}});
  if(changed.count!==1)throw Error("R54 learning write conflict.");
}
export async function restoreR54LearningGuide(client:Prisma.TransactionClient,before:R53GuideRow,after:R53GuideRow){
  if(process.env.MPG_R54_LEARNING_OPERATOR!=="1"||process.env.MPG_R54_QUALIFICATION_OPERATOR!==undefined||process.env.MPG_GRIOTTE_CATALOGUE_AUTHORITY==="1"||before.id!==after.id||before.gameId!==after.gameId||before.guestShareCode!==after.guestShareCode)throw Error("R54 learning rollback refused.");
  const {canonicalGuideSha}=await import("@/lib/griotte/consultation-pin");
  const current=await readR53GuideRow(client,before.gameId);
  if(!current||canonicalGuideSha(current)!==canonicalGuideSha(after)||canonicalGuideSha(before.guestEtapes)!==canonicalGuideSha(after.guestEtapes))throw Error("R54 learning rollback conflict.");
  const result=await client.rulesGuide.updateMany({where:{id:after.id,gameId:after.gameId,updatedAt:new Date(after.updatedAt)},data:{content:before.content as unknown as Prisma.InputJsonValue,updatedAt:new Date(before.updatedAt)}});
  if(result.count!==1)throw Error("R54 learning rollback write conflict.");
}
