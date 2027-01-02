// Livrets de règles en PDF. SEUL module autorisé à toucher à leurs fichiers
// et à leur table (cf. CLAUDE.md, couches).
//
// Le fichier vit sur le disque, sous un nom aléatoire : jamais celui envoyé
// par le navigateur, qui ne sert qu'au téléchargement. En base, sa fiche.
// Sur le NAS, le dossier est monté dans le conteneur (docker-compose.yml).

import "server-only";
import { createReadStream } from "node:fs";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import path from "node:path";
import { Readable } from "node:stream";
import { db } from "@/lib/db";
import { resolveLibraryAccess } from "@/server/library-share";
import {rawRulesQuarantined} from "./griotte-raw-quarantine";
import { logger } from "@/lib/logger";
import { MAX_RULEBOOKS_PER_GAME, MAX_PRIVATE_REFERENCE_PDF_BYTES, isPdf } from "@/lib/validation/rulebook";
import { compressPdf } from "@/server/pdf-compress";

// Le dossier vient de l'environnement : le build ne peut pas savoir quels
// fichiers seront lus, et embarquait TOUT le projet dans l'image (src, e2e,
// scripts…). Les commentaires turbopackIgnore lui disent de ne rien tracer
// ici : les livrets ne sont jamais dans l'image, ils sont sur le disque du
// NAS (docker-compose.yml).
function rulebooksDir(): string {
  return (
    process.env.RULEBOOKS_DIR ??
    path.join(/* turbopackIgnore: true */ process.cwd(), ".rulebooks")
  );
}

function filePath(storedName: string): string {
  return path.join(/* turbopackIgnore: true */ rulebooksDir(), storedName);
}

// Secondary reference sources installed by the private operator must not
// expand existing guest sharing or upload bytes to a legacy external bot.
// The name is assigned server-side; ordinary uploads are UUIDs.
export const INTERNAL_REFERENCE_PREFIX="griotte-reference-";
export const isInternalReference=(storedName:string)=>storedName.startsWith(INTERNAL_REFERENCE_PREFIX);
export async function listRulebooks(gameId: string, audience:"owner"|"guest"="owner") {
  if(await rawRulesQuarantined(gameId))return [];
  return db.gameRulebook.findMany({
    where: { gameId, ...(audience==="guest"?{NOT:{storedName:{startsWith:INTERNAL_REFERENCE_PREFIX}}}:{}) },
    orderBy: { uploadedAt: "asc" },
    select: { id: true, title: true, sizeBytes: true },
  });
}

export type RulebookSummary = Awaited<ReturnType<typeof listRulebooks>>[number];

type AddRulebookInput={gameId:string;title:string;fileName:string;bytes:Uint8Array};
export async function addRulebook(input:AddRulebookInput):Promise<{ok:true;id:string}|{ok:false;error:string}>{return storeRulebook(input,false);}
// Only invoked behind a private operator command, never the ordinary browser/MCP
// upload. No compression is launched: the authority pins the exact PDF bytes.
// Prefix has existing guest and bot exclusion semantics.
export async function addCatalogueReferenceRulebook(input:AddRulebookInput&{expectedSha:string}){
 if(process.env.MPG_R51_OPERATOR_INSTALL!=="1"||!/^[a-f0-9]{64}$/.test(input.expectedSha)||!isPdf(input.bytes)||input.bytes.length<5||input.bytes.length>MAX_PRIVATE_REFERENCE_PDF_BYTES||createHash("sha256").update(input.bytes).digest("hex")!==input.expectedSha||!input.title.trim()||input.title.length>200||!/^[^\x00-\x1f\x7f/\\]+\.pdf$/i.test(input.fileName)||input.fileName.length>255)return {ok:false as const,error:"Référence privée invalide ou non autorisée."};
 return storeRulebook(input,true);
}
async function storeRulebook(input:AddRulebookInput,internal:boolean):Promise<{ok:true;id:string}|{ok:false;error:string}>{
  const { gameId, title, fileName, bytes } = input;
  if(await rawRulesQuarantined(gameId))return {ok:false,error:"Règles temporairement protégées."};
  const game = await db.game.findUnique({
    where: { id: gameId },
    select: { _count: { select: { rulebooks: true } } },
  });
  if (!game) return { ok: false, error: "Jeu introuvable." };
  if (game._count.rulebooks >= MAX_RULEBOOKS_PER_GAME) {
    return {
      ok: false,
      error: `${MAX_RULEBOOKS_PER_GAME} livrets maximum par jeu.`,
    };
  }

  const storedName = `${internal?INTERNAL_REFERENCE_PREFIX:""}${randomUUID()}.pdf`;
  await mkdir(rulebooksDir(), { recursive: true });
  await writeFile(filePath(storedName), bytes,internal?{flag:"wx",mode:0o600}:undefined);
  try {
    const row = await db.gameRulebook.create({
      data: {
        gameId,
        title,
        fileName,
        storedName,
        sizeBytes: bytes.byteLength,
      },
      select: { id: true },
    });
    return { ok: true, id: row.id };
  } catch (err) {
    await rm(filePath(storedName), { force: true });
    throw err;
  }
}

/**
 * Compresse un livret déjà enregistré (server/pdf-compress.ts) et le
 * remplace si le résultat est plus léger. Lancé après la réponse à
 * l'envoi : le livret a pu être retiré entre-temps.
 */
export async function compressRulebook(id: string): Promise<void> {
  const before = await db.gameRulebook.findUnique({
    where: { id },
    select: { storedName: true },
  });
  if (!before||isInternalReference(before.storedName)) return;
  const bytes = await readRulebookBytes(before.storedName);
  if (!bytes) return;

  const smaller = await compressPdf(bytes);
  if (!smaller || smaller.byteLength >= bytes.byteLength) {
    logger.info("livret non compressé", { rulebookId: id, size: bytes.byteLength });
    return;
  }

  // Nouveau fichier, puis la fiche, puis l'ancien fichier : un livret
  // ouvert pendant ce temps reste lisible.
  const storedName = `${randomUUID()}.pdf`;
  await writeFile(filePath(storedName), smaller);
  const updated = await db.gameRulebook.updateMany({
    where: { id, storedName: before.storedName },
    data: { storedName, sizeBytes: smaller.byteLength },
  });
  if (updated.count === 0) {
    // Retiré (ou déjà remplacé) pendant la compression.
    await rm(filePath(storedName), { force: true });
    return;
  }
  await rm(filePath(before.storedName), { force: true });
  logger.info("livret compressé", {
    rulebookId: id,
    sizeBefore: bytes.byteLength,
    sizeAfter: smaller.byteLength,
  });
}

/** Le jeu du livret retiré, ou null s'il n'existe plus. */
export async function deleteRulebook(
  id: string,
): Promise<{ gameId: string } | null> {
  const row = await db.gameRulebook.findUnique({
    where: { id },
    select: { gameId: true, storedName: true },
  });
  if (!row||await rawRulesQuarantined(row.gameId)) return null;
  await db.gameRulebook.delete({ where: { id } });
  await rm(filePath(row.storedName), { force: true });
  return { gameId: row.gameId };
}

/** Les fichiers de ces jeux, à relever AVANT de les supprimer de la base. */
export async function listRulebookFiles(gameIds: string[]): Promise<string[]> {
  const rows = await db.gameRulebook.findMany({
    where: { gameId: { in: gameIds } },
    select: { storedName: true },
  });
  return rows.map((r) => r.storedName);
}

export async function removeRulebookFiles(
  storedNames: string[],
): Promise<void> {
  await Promise.all(
    storedNames.map((name) => rm(filePath(name), { force: true })),
  );
}

const FILE_SELECT = { fileName: true, storedName: true, gameId:true } as const;
async function allowedRulebook(row:{gameId:string;fileName:string;storedName:string}|null,guest=false){
 return row&&(!guest||!isInternalReference(row.storedName))&&!await rawRulesQuarantined(row.gameId)?{fileName:row.fileName,storedName:row.storedName}:null;
}

export async function getRulebookFile(id: string) {
  return allowedRulebook(await db.gameRulebook.findUnique({ where: { id }, select: FILE_SELECT }));
}

/** Un livret, seulement si son jeu est proposé à cette soirée. */
export async function getRulebookFileForGuest(id: string, shareCode: string) {
  return allowedRulebook(await db.gameRulebook.findFirst({
    where: { id, game: { nightGames: { some: { night: { shareCode } } } } },
    select: FILE_SELECT,
  }),true);
}

/**
 * Un livret pour un ami à qui l'on a partagé la ludothèque : son jeu doit
 * être dans la collection, et le lien encore ouvert.
 */
export async function getRulebookFileForLibraryShare(id: string, shareCode: string) {
  const access = await resolveLibraryAccess(shareCode);
  // Le nouvel espace ne constitue jamais une permission sur les PDF.
  if (!access || access.workspace) return null;
  return allowedRulebook(await db.gameRulebook.findFirst({
    where: { id, game: { partedAt: null } },
    select: FILE_SELECT,
  }),true);
}

/**
 * Les livrets à joindre à une question du bot de règles : ceux du jeu,
 * puis ceux de ses extensions possédées. Le plus ancien d'abord.
 */
export async function listRulebooksForBot(gameId: string, take: number) {
  if(await rawRulesQuarantined(gameId))return [];
  const books = await db.gameRulebook.findMany({
    where: {
      NOT:{storedName:{startsWith:INTERNAL_REFERENCE_PREFIX}},
      OR: [
        { gameId },
        { game: { parentGameId: gameId, partedAt: null } },
      ],
    },
    orderBy: { uploadedAt: "asc" },
    select: {
      id: true,
      title: true,
      storedName: true,
      gameId: true,
      game: { select: { name: true } },
    },
  });
  // Le jeu de base avant ses extensions.
  const visible=(await Promise.all(books.map(async book=>await rawRulesQuarantined(book.gameId)?null:book))).filter(book=>book!==null);
  return visible
    .sort((a, b) => Number(b.gameId === gameId) - Number(a.gameId === gameId))
    .slice(0, take);
}

/** Le contenu d'un livret, pour l'envoyer au bot. null si le fichier manque. */
export async function readRulebookBytes(storedName: string): Promise<Buffer | null> {
  return readFile(filePath(storedName)).catch(() => null);
}

/** Sert le PDF au navigateur, qui l'ouvre dans sa propre visionneuse. */
export async function rulebookResponse(file: {
  fileName: string;
  storedName: string;
}): Promise<Response> {
  const target = filePath(file.storedName);
  const info = await stat(target).catch(() => null);
  if (!info) return new Response("Fichier introuvable", { status: 404 });

  return new Response(
    Readable.toWeb(createReadStream(target)) as ReadableStream,
    {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Length": String(info.size),
        "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}

/** A private rulebook row is bound to the exact game before reading bytes.
 * Its storage name never comes from the client. Check the live file, not just
 * a metadata string, on each guided consultation. */
export async function verifyRulebookForConsultation(gameId: string, id: string, expectedSha: string, expectedBytes: number) {
  const { createHash } = await import("node:crypto");
  const row = await db.gameRulebook.findFirst({
    where: { gameId, id },
    select: { id: true, storedName: true, sizeBytes: true },
  });
  // Restrict to the private upload naming contract (uuid.pdf); reject malformed legacy paths.
  if (!row || !/^[a-zA-Z0-9-]+\.pdf$/.test(row.storedName)) return null;
  const { lstat, open, realpath } = await import("node:fs/promises");
  const { constants } = await import("node:fs");
  if (typeof constants.O_NOFOLLOW !== "number" || !Number.isSafeInteger(expectedBytes) || expectedBytes <= 0 || expectedBytes > (isInternalReference(row.storedName) ? MAX_PRIVATE_REFERENCE_PDF_BYTES : 32 * 1024 * 1024) || row.sizeBytes !== expectedBytes) return null;
  let verified = false;
  try {
    const dir = await realpath(rulebooksDir());
    const candidate = path.join(/* turbopackIgnore: true */ dir, row.storedName);
    if (path.dirname(candidate) !== dir) return null;
    const before = await lstat(candidate);
    if (!before.isFile() || before.isSymbolicLink() || before.size !== row.sizeBytes) return null;
    const fd = await open(candidate, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    try {
      const first = await fd.stat();
      if (!first.isFile() || first.dev !== before.dev || first.ino !== before.ino || first.size !== row.sizeBytes) return null;
      const hash = createHash("sha256");
      const bytes = Buffer.alloc(Math.min(expectedBytes,256*1024));
      let offset=0;
      while(offset<expectedBytes){
        const {bytesRead}=await fd.read(bytes,0,Math.min(bytes.length,expectedBytes-offset),offset);
        if(!bytesRead)return null;
        hash.update(bytes.subarray(0,bytesRead));
        offset+=bytesRead;
      }
      const after = await fd.stat();
      const named = await lstat(candidate);
      verified = after.isFile() && named.isFile() && !named.isSymbolicLink() && after.dev === named.dev && after.ino === named.ino &&
        after.size === first.size && after.mtimeMs === first.mtimeMs && after.ctimeMs === first.ctimeMs &&
        named.size === after.size && named.mtimeMs === after.mtimeMs && named.ctimeMs === after.ctimeMs &&
        hash.digest("hex") === expectedSha;
    } finally { await fd.close(); }
  } catch { return null; }
  if (!verified) return null;
  const still = await db.gameRulebook.findFirst({ where: { gameId, id, storedName: row.storedName, sizeBytes: row.sizeBytes }, select: { id: true } });
  return still ? { id: still.id, sha256: expectedSha } : null;
}


// R53: row-only operations for the atomic multi-game transaction. Files are
// already published and hash-verified in private storage before this is called.
// No ordinary upload, compression or external bot pathway is reused.
export async function readR53BookRows(client:import("@prisma/client").Prisma.TransactionClient,gameIds:string[]){
  const rows=await client.gameRulebook.findMany({where:{gameId:{in:gameIds}},orderBy:[{gameId:"asc"},{id:"asc"}]});
  return rows.map(row=>({...row,uploadedAt:row.uploadedAt.toISOString()}));
}
export type R53BookRow=Awaited<ReturnType<typeof readR53BookRows>>[number];
export async function createR53BookRow(client:import("@prisma/client").Prisma.TransactionClient,input:{
  id:string;gameId:string;title:string;fileName:string;storedName:string;sizeBytes:number;
}){
  if(process.env.MPG_R53_PRODUCTION_OPERATOR!=="1"||!/^r53-[a-f0-9]{64}$/.test(input.id)||
    input.storedName!==INTERNAL_REFERENCE_PREFIX+input.id+".pdf"||await rawRulesQuarantined(input.gameId,client)||
    input.sizeBytes<5||input.sizeBytes>64*1024*1024)throw Error("R53 reference row refused.");
  if(await client.gameRulebook.count({where:{gameId:input.gameId}})>=MAX_RULEBOOKS_PER_GAME)throw Error("R53 reference limit changed.");
  return client.gameRulebook.create({data:input});
}
export async function deleteR53BookRows(client:import("@prisma/client").Prisma.TransactionClient,rows:readonly R53BookRow[]){
  if(process.env.MPG_R53_PRODUCTION_OPERATOR!=="1"||rows.some(r=>!/^r53-[a-f0-9]{64}$/.test(r.id)||r.storedName!==INTERNAL_REFERENCE_PREFIX+r.id+".pdf"))
    throw Error("R53 rollback reference identity refused.");
  for(const row of rows){
    const deleted=await client.gameRulebook.deleteMany({where:{id:row.id,gameId:row.gameId,storedName:row.storedName,sizeBytes:row.sizeBytes,uploadedAt:new Date(row.uploadedAt)}});
    if(deleted.count!==1)throw Error("R53 rollback reference changed.");
  }
}
