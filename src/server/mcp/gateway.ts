import {rawRulesQuarantined,quarantinedRawContent,quarantinedGuideReplay} from "../griotte-raw-quarantine";
import { RulesGuideLearningConflict } from "@/server/rules-guide";
import "server-only";
import { createHash } from "node:crypto";
import { Prisma } from "@prisma/client";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { db } from "@/lib/db";
import { gameRatingSchema } from "@/lib/validation/game";
import { setPersonalRating } from "@/server/games";
import { registerDomainTools } from "./domains";
import scopeNames from "./scopes.json";
import { oauthToolMeta } from "./oauth";

export const scopes = scopeNames;
type Scope = string;
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const activeGrant = (tokenHash: string) => ({ tokenHash, revokedAt: null, expiresAt: { gt: new Date() } });

export async function authenticate(token: string) {
  if (!/^mpg_[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const grant = await db.mcpGrant.findFirst({ where: { ...activeGrant(digest(token)), oauthSubjectKey: null } });
  // La collection, les joueurs et le journal sont globaux dans le modèle mono-propriétaire.
  if (!grant || await db.user.count() !== 1) return null;
  return grant;
}

type Grant = NonNullable<Awaited<ReturnType<typeof authenticate>>>;
type Client = Prisma.TransactionClient;
const gameSelect = {
  id: true, name: true, minPlayers: true, maxPlayers: true, partedAt: true,
  personalNote: { select: { userId: true, rating: true, updatedAt: true } },
} satisfies Prisma.GameSelect;

async function readGame(client: Client, ownerId: string, id: string) {
  const game = await client.game.findUnique({ where: { id }, select: gameSelect });
  if (!game || (game.personalNote && game.personalNote.userId !== ownerId)) {
    throw new Error("Jeu introuvable.");
  }
  const { personalNote, ...data } = game;
  return {
    ...data, rating: personalNote?.rating ?? null,
    version: digest(JSON.stringify([id, personalNote?.rating, personalNote?.updatedAt])),
  };
}

function reply(value: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(value) }] };
}

const ratingInput = gameRatingSchema.extend({
  version: z.string().regex(/^[0-9a-f]{64}$/),
  requestId: z.uuid(),
}).strict();

export function createGateway(grant: Grant, oauth = false) {
  const server = new McpServer({ name: "mon-petit-grenier", version: "0.1.0" });
  const allowed = (scope: Scope) => grant.scopes.includes(scope);
  const meta = (required: string[]) => oauth ? oauthToolMeta(required) : undefined;

  if (allowed("library.read")) {
    server.registerTool("library_list", {
      description: "Lister ou rechercher les jeux disponibles par nom, avec pagination par identifiant.",
      inputSchema: z.object({ after: z.string().min(1).optional(), search: z.string().trim().min(1).max(120).optional(), limit: z.number().int().min(1).max(100).default(30) }).strict(),
      annotations: { readOnlyHint: true },
      _meta: meta(["library.read"]),
    }, async ({ after, search, limit }) => {
      try {
        const rows = await db.game.findMany({
          where: { partedAt: null, id: after ? { gt: after } : undefined, name: search ? { contains: search, mode: "insensitive" } : undefined },
          select: { id: true, name: true }, orderBy: { id: "asc" }, take: limit + 1,
        });
        const items = rows.slice(0, limit);
        return reply({ items, next: rows.length > limit ? items.at(-1)?.id : null });
      } catch {
        return { ...reply({ error: "Lecture impossible." }), isError: true };
      }
    });
    server.registerTool("library_get", {
      description: "Lire un jeu et sa note personnelle sur 10 (1..10 par pas de 0,5, null si non noté) avec la version de la note.",
      inputSchema: z.object({ gameId: gameRatingSchema.shape.gameId }).strict(),
      annotations: { readOnlyHint: true },
      _meta: meta(["library.read"]),
    }, async ({ gameId }) => {
      try {
        return reply(await readGame(db, grant.ownerId, gameId));
      } catch {
        return { ...reply({ error: "Jeu introuvable ou lecture impossible." }), isError: true };
      }
    });
  }

  const write = <T extends z.ZodObject, P = undefined>(name: string, description: string, required: string[], schema: T, run: (tx: Client, input: z.output<T>, prepared: P) => Promise<unknown>, prepare?: (input: z.output<T>) => Promise<P>) => {
    if (!required.every(allowed)) return;
    server.registerTool(name, {
      description, inputSchema: schema as z.ZodObject,
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: Boolean(prepare) },
      _meta: meta(required),
    }, async (raw) => {
      try {
        const input = schema.parse(raw);
        const requestId = z.object({ requestId: z.uuid() }).parse(input).requestId;
        const fingerprint = digest(JSON.stringify(input));
        const authorize = async (tx: Client) => {
          if(name==="guide_save"){
           const guideInput=input as {gameId?:string;guide?:unknown};
           if(!guideInput.gameId||quarantinedRawContent(guideInput.guide)||await rawRulesQuarantined(guideInput.gameId,tx))throw new Error("Guide temporairement protégé.");
          }
          const current = await tx.mcpGrant.findFirst({ where: { id: grant.id, ...activeGrant(grant.tokenHash) } });
          if (!current || !required.every(scope => current.scopes.includes(scope)) || await tx.user.count() !== 1) {
            throw new Error("Accès révoqué.");
          }
        };
        const findPrior = async (tx: Client) => {
          const prior = await tx.mcpChange.findUnique({ where: { grantId_requestId: { grantId: grant.id, requestId } } });
          if(prior&&name==="guide_save"&&quarantinedGuideReplay(prior.result))throw new Error("Guide temporairement protégé.");
          if (prior && (prior.tool !== name || prior.fingerprint !== fingerprint)) throw new Error("UUID déjà utilisé.");
          return prior;
        };
        let prepared: P | undefined;
        if (prepare) {
          // BGG peut attendre plusieurs secondes : aucun appel réseau dans
          // la transaction d'écriture. Un rejeu ne dépend pas de BGG.
          const prior = await db.$transaction(async tx => {
            await authorize(tx);
            return findPrior(tx);
          }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
          if (prior) return reply(prior.result);
          prepared = await prepare(input);
        }
        const result = await db.$transaction(async (tx) => {
          // Les droits et le rejeu sont revérifiés après la préparation :
          // une révocation ou une écriture concurrente peut être survenue.
          await authorize(tx);
          const prior = await findPrior(tx);
          if (prior) return prior.result;
          const result = JSON.parse(JSON.stringify(await run(tx, input, prepared as P))) as Prisma.InputJsonValue;
          await tx.mcpChange.create({ data: { grantId: grant.id, requestId, tool: name, fingerprint, result } });
          return result;
        }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
        return reply(result);
      } catch (error) {
        const message = error instanceof Prisma.PrismaClientKnownRequestError
          ? "Conflit ou écriture impossible. Relire puis réessayer avec le même UUID si nécessaire."
          : error instanceof RulesGuideLearningConflict ? error.message
          : error instanceof Error && ["Accès révoqué.", "UUID déjà utilisé.", "Version périmée. Relire le jeu.", "Jeu introuvable.", "Version périmée.", "Enregistrement introuvable.", "Joueur inconnu.", "Joueur répété.", "Un jeu de ce nom existe déjà.", "Ce jeu BGG existe déjà dans la ludothèque ou les archives.", "Lien ou identifiant BGG invalide.", "Jeu BGG introuvable.", "BGG indisponible. Réessayer plus tard.", "Ce titre ne correspond pas à un nom connu de BGG.", "Un jeu ne peut pas être sa propre extension.", "Jeu de base introuvable.", "Extension introuvable.", "Un jeu archivé ne peut pas être rattaché.", "Le jeu de base est déjà une extension d'un autre jeu.", "Ce jeu a déjà des extensions liées — il ne peut pas devenir lui-même une extension.", "Extension déjà rattachée à un autre jeu.", "BGG ne référence pas cette fiche comme une extension."].includes(error.message)
            ? error.message : "Écriture impossible.";
        return { ...reply({ error: message }), isError: true };
      }
    });
  };
  write("library_set_rating", "Modifier la note personnelle (1 à 10 points par pas de 0,5, nombre JSON, null pour effacer), avec version lue et UUID stable pour chaque intention.", ["library.read", "library.rating.write"], ratingInput, async (tx, input) => {
    const before = await readGame(tx, grant.ownerId, input.gameId);
    if (before.version !== input.version) throw new Error("Version périmée. Relire le jeu.");
    await setPersonalRating(input.gameId, input.rating, grant.ownerId, tx);
    return { before, after: await readGame(tx, grant.ownerId, input.gameId) };
  });
  registerDomainTools(server, grant.ownerId, allowed, write, meta);
  return server;
}
