import "server-only";
import { createHash } from "node:crypto";
import type { Prisma } from "@prisma/client";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { db } from "@/lib/db";
import { bggDetailsToFormValues, gameFormSchema } from "@/lib/validation/game";
import { gameFocusSchema } from "@/lib/validation/game-focus";
import { getGameFocus, listGameFocuses, setGameFocus } from "@/server/game-focus";
import { getGameDetails, type BggGameDetails } from "@/lib/bgg";
import { parseBggIdInput } from "@/lib/bgg-search-rank";
import { suggestTagIds } from "@/lib/bgg-tags";
import { rulesGuideImportSchema } from "@/lib/validation/rules-guide";
import { nightFormSchema } from "@/lib/validation/night";
import { historicalMcpPlaySchema, normalizePlayForDb, normalizeScoreLine, playFormSchema } from "@/lib/validation/play";
import { playerNameSchema } from "@/lib/validation/player";
import { lendGameSchema, returnLoanSchema } from "@/lib/validation/loan";
import { normalizePlayerName } from "@/lib/player-name";
import { createGame, linkExtensionToGame, listTagsForBgg, updateGame } from "@/server/games";
import { saveRulesGuide, parseStoredGuide } from "@/server/rules-guide";
import {rawRulesQuarantined,quarantinedRawContent} from "../griotte-raw-quarantine";
import { createNight, setNightRecap } from "@/server/nights";
import { createPlay } from "@/server/plays";
import { createPlayWithScores, findOrCreatePlayer, renamePlayer } from "@/server/players";
import { lendGame, returnLoan } from "@/server/loans";
import { saveWish } from "@/server/lists";

type Tx = Prisma.TransactionClient;
type Write = <T extends z.ZodObject, P = undefined>(name: string, description: string, scopes: string[], schema: T, run: (tx: Tx, input: z.output<T>, prepared: P) => Promise<unknown>, prepare?: (input: z.output<T>) => Promise<P>) => void;
const id = z.string().min(1).max(100);
const version = z.string().regex(/^[0-9a-f]{64}$/);
const requestId = z.uuid();

// Ne jamais requêter l'URL fournie : elle désigne uniquement un ID sur le
// client BGG existant, qui appelle son endpoint fixe avec le token serveur.
const bggReference = z.string().trim().min(1).max(2048).refine(ref => {
  const parsed = parseBggIdInput(ref);
  return parsed !== null && Number.isSafeInteger(parsed.id) &&
    (parsed.kind === "number" || /^(?:https?:\/\/)?(?:www\.)?boardgamegeek\.com\/(?:boardgame|boardgameexpansion|boardgameaccessory|thing)\/\d+(?:[/?#]|$)/i.test(ref));
}, "Lien ou identifiant BGG invalide.");
const pagination = z.object({ after: id.optional(), limit: z.number().int().min(1).max(100).default(30) });
const hash = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const stamp = <T>(value: T) => ({ value, version: hash(value) });
function checkVersion(value: unknown, expected: string) {
  if (hash(value) !== expected) throw new Error("Version périmée.");
}
function found<T>(value: T | null): T {
  if (value === null) throw new Error("Enregistrement introuvable.");
  return value;
}
function page<T extends { id: string }>(rows: T[], limit: number) {
  const items = rows.slice(0, limit);
  return { items, next: rows.length > limit ? items.at(-1)?.id : null };
}
const cursor = ({ after, limit }: z.output<typeof pagination>) => ({
  where: { id: after ? { gt: after } : undefined }, orderBy: { id: "asc" as const }, take: limit + 1,
});
function reply(value: unknown) {
  return { content: [{ type: "text" as const, text: JSON.stringify(value) }] };
}

export function registerDomainTools(server: McpServer, ownerId: string, allowed: (scope: string) => boolean, write: Write, meta: (scopes: string[]) => Record<string, unknown> | undefined = () => undefined) {
  const read = <T extends z.ZodObject>(name: string, description: string, required: string[], schema: T, run: (input: z.output<T>) => Promise<unknown>) => {
    if (!required.every(allowed)) return;
    server.registerTool(name, { description, inputSchema: schema as z.ZodObject, annotations: { readOnlyHint: true }, _meta: meta(required) }, async (raw) => {
      try { return reply(await run(schema.parse(raw))); }
      catch { return { ...reply({ error: "Enregistrement introuvable ou lecture impossible." }), isError: true }; }
    });
  };

  const game = async (tx: Tx, gameId: string) => {
    const row = found(await tx.game.findUnique({ where: { id: gameId }, include: { types: { select: { id: true }, orderBy: { id: "asc" } }, personalNote: true } }));
    if (row.personalNote && row.personalNote.userId !== ownerId) throw new Error("Jeu introuvable.");
    return row;
  };
  read("game_get", "Lire la fiche complète du jeu et sa version.", ["library.read"], z.object({ gameId: id }), async input => stamp(await game(db, input.gameId)));
  read("game_focus_get", "Lire les intentions Jouer/Apprendre d’un jeu de la collection, avec leur version.", ["library.read"], z.object({ gameId: id }), async ({ gameId }) => stamp(await getGameFocus(ownerId, gameId)));
  read("game_focus_list", "Lister les jeux que le propriétaire souhaite jouer ou apprendre bientôt, avec leurs intentions et leur version.", ["library.read"], pagination, async ({ after, limit }) => {
    const rows = (await listGameFocuses(ownerId))
      .filter(row => !after || row.gameId > after)
      .sort((a, b) => a.gameId < b.gameId ? -1 : a.gameId > b.gameId ? 1 : 0);
    const items = rows.slice(0, limit).map(row => ({
      gameId: row.gameId, name: row.game.name, hasGuide: row.game.rulesGuide !== null,
      ...stamp({ play: row.play, learn: row.learn }),
    }));
    return { items, next: rows.length > limit ? items.at(-1)?.gameId : null };
  });
  write("game_focus_set", "Activer ou retirer une seule intention (play = Jouer, learn = Apprendre), sans changer la note ni l’autre intention. Lire la version via game_focus_get ou game_focus_list.", ["library.read", "library.games.write"], gameFocusSchema.extend({ requestId, version }), async (tx, input) => {
    const before = await getGameFocus(ownerId, input.gameId, tx);
    checkVersion(before, input.version);
    const after = await setGameFocus(ownerId, input.gameId, input.intent, input.active, tx);
    return { gameId: input.gameId, before, after };
  });
  write("game_create", "Ajouter une fiche de jeu manuelle.", ["library.read", "library.games.write"], z.object({ requestId, game: gameFormSchema }), async (tx, input) => {
    if (await tx.game.findFirst({ where: { name: { equals: input.game.name, mode: "insensitive" }, partedAt: null }, select: { id: true } })) throw new Error("Un jeu de ce nom existe déjà.");
    const created = await createGame(input.game, ownerId, undefined, tx);
    return { after: await game(tx, created.id) };
  });
  const linkExtension = async (tx: Tx, parentId: string, extensionId: string) => {
    const result = await linkExtensionToGame(parentId, extensionId, tx, { refuseReparent: true });
    if (!result.ok) throw new Error(result.reason);
  };
  write("game_link_extension", "Rattacher une extension déjà présente au jeu de base choisi explicitement. Lire les deux fiches via game_get et fournir leurs versions. Refuse les jeux archivés, les cycles, les extensions d'extensions et tout changement d'un parent déjà attribué.", ["library.read", "library.games.write"], z.object({
    requestId, parentId: id, parentVersion: version, extensionId: id, version,
  }).strict(), async (tx, input) => {
    const parent = await game(tx, input.parentId);
    const before = await game(tx, input.extensionId);
    checkVersion(parent, input.parentVersion);
    checkVersion(before, input.version);
    await linkExtension(tx, parent.id, before.id);
    return { before, after: await game(tx, before.id), parent: { id: parent.id, name: parent.name } };
  });
  write("game_import_bgg", "Ajouter un jeu depuis une URL BoardGameGeek ou un ID BGG (texte). Conserve le lien BGG, la note, les joueurs idéaux et la vignette ; utilise les tags existants. Un titre alternatif BGG et une description française facultatifs sont possibles. Pour une extension BGG, fournir facultativement parent (gameId et version lue via game_get) si le jeu de base est explicitement choisi. Refuse les doublons et les jeux archivés ; aucun rattachement automatique.", ["library.read", "library.games.write"], z.object({
    requestId,
    source: bggReference,
    name: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().min(1).max(10000).optional(),
    parent: z.object({ gameId: id, version }).strict().optional(),
  }).strict(), async (tx, input, details: BggGameDetails) => {
    const parent = input.parent ? await game(tx, input.parent.gameId) : null;
    if (input.parent && parent) checkVersion(parent, input.parent.version);
    if (await tx.game.findUnique({ where: { bggId: details.bggId }, select: { id: true } })) {
      throw new Error("Ce jeu BGG existe déjà dans la ludothèque ou les archives.");
    }
    const form = bggDetailsToFormValues(details, { name: input.name });
    // Les titres BGG alternatifs (notamment VF) évitent de doubler une
    // fiche manuelle existante. Ne pas modifier une fiche pour la rattacher.
    const names = [form.name, details.name, ...details.alternateNames];
    if (await tx.game.findFirst({ where: { OR: names.map(name => ({ name: { equals: name, mode: "insensitive" as const } })), partedAt: null }, select: { id: true } })) {
      throw new Error("Un jeu de ce nom existe déjà.");
    }
    const values = gameFormSchema.parse({
      ...form,
      description: input.description ?? form.description,
      typeIds: suggestTagIds(details, await listTagsForBgg(tx)),
    });
    const created = await createGame(values, ownerId, {
      bggId: details.bggId,
      bggRating: details.bggRating,
      bestPlayers: details.bestPlayers,
      thumbnailUrl: details.thumbnailUrl,
    }, tx);
    if (parent) await linkExtension(tx, parent.id, created.id);
    return { after: await game(tx, created.id), isExpansion: details.isExpansion };
  }, async input => {
    const requested = parseBggIdInput(input.source);
    if (!requested) throw new Error("Lien ou identifiant BGG invalide.");
    let details: BggGameDetails | null;
    try {
      details = await getGameDetails(requested.id);
    } catch {
      throw new Error("BGG indisponible. Réessayer plus tard.");
    }
    if (!details || details.bggId !== requested.id || !details.name.trim()) throw new Error("Jeu BGG introuvable.");
    if (input.parent && !details.isExpansion) {
      throw new Error("BGG ne référence pas cette fiche comme une extension.");
    }
    if (input.name && ![details.name, ...details.alternateNames].includes(input.name)) {
      throw new Error("Ce titre ne correspond pas à un nom connu de BGG.");
    }
    return details;
  });
  write("game_update", "Corriger une fiche complète avec sa version.", ["library.read", "library.games.write"], z.object({ requestId, gameId: id, version, game: gameFormSchema }), async (tx, input) => {
    const before = await game(tx, input.gameId);
    checkVersion(before, input.version);
    await updateGame(input.gameId, input.game, ownerId, tx);
    return { before, after: await game(tx, input.gameId) };
  });

  const guide = async (tx: Tx, gameId: string) => tx.rulesGuide.findUnique({ where: { gameId }, select: { content: true, updatedAt: true } });
  read("guide_get", "Lire le guide des règles et sa version (null si absent).", ["guides.read"], z.object({ gameId: id }), async ({ gameId }) => {
    if(await rawRulesQuarantined(gameId))throw new Error("Guide temporairement protégé.");
    const row = await guide(db, gameId);
    if(row&&quarantinedRawContent(row.content))throw new Error("Guide temporairement protégé.");
    return { guide: row ? parseStoredGuide(gameId, row) : null, version: hash(row) };
  });
  write("guide_save", "Importer ou remplacer un guide validé par le schéma métier.", ["guides.read", "guides.write"], z.object({ requestId, gameId: id, version, guide: rulesGuideImportSchema }), async (tx, input) => {
    const before = await guide(tx, input.gameId);
    checkVersion(before, input.version);
    await saveRulesGuide(input.gameId, input.guide, tx);
    return { gameId: input.gameId, before, after: await guide(tx, input.gameId) };
  });

  const nightFields = { id: true, title: true, date: true, datePending: true, location: true, description: true, recap: true, updatedAt: true, dateOptions: { select: { id: true, date: true }, orderBy: { id: "asc" } }, nightGames: { select: { id: true, gameId: true, wasPlayed: true }, orderBy: { id: "asc" } } } satisfies Prisma.NightSelect;
  const night = async (tx: Tx, nightId: string) => found(await tx.night.findFirst({ where: { id: nightId, ownerId }, select: nightFields }));
  read("night_list", "Lister les soirées du propriétaire.", ["nights.read"], pagination, async input => {
    const args = cursor(input);
    return page(await db.night.findMany({ ...args, where: { ...args.where, ownerId }, select: { id: true, title: true, date: true, datePending: true } }), input.limit);
  });
  read("night_get", "Lire une soirée et ses propositions, sans lien invité.", ["nights.read"], z.object({ nightId: id }), async ({ nightId }) => stamp(await night(db, nightId)));
  write("night_create", "Créer une soirée sans envoyer d'invitations.", ["nights.read", "nights.write"], z.object({ requestId, night: nightFormSchema }), async (tx, input) => {
    const created = await createNight(input.night, ownerId, tx);
    return { after: await night(tx, created.id) };
  });
  write("night_set_recap", "Modifier les notes de bilan d'une soirée.", ["nights.read", "nights.write"], z.object({ requestId, nightId: id, version, recap: z.string().trim().max(5000) }), async (tx, input) => {
    const before = await night(tx, input.nightId);
    checkVersion(before, input.version);
    await setNightRecap(input.nightId, input.recap || null, tx);
    return { before, after: await night(tx, input.nightId) };
  });

  read("journal_list", "Lister les parties enregistrées, éventuellement pour un jeu.", ["journal.read"], pagination.extend({ gameId: id.optional() }), async input => {
    const args = cursor(input);
    return page(await db.play.findMany({ ...args, where: { ...args.where, gameId: input.gameId }, select: { id: true, gameId: true, playedAt: true, playersCount: true, context: true, memory: true, durationSeconds: true, roundCount: true, nightId: true } }), input.limit);
  });
  write("journal_create", "Enregistrer une partie hors soirée sans détail des scores.", ["journal.read", "journal.write"], z.object({ requestId, gameId: id, play: playFormSchema }), async (tx, input) => {
    const created = await createPlay(input.gameId, normalizePlayForDb(input.play), tx);
    return { after: await tx.play.findUniqueOrThrow({ where: { id: created.id } }) };
  });
  read("scores_get", "Lire les scores et gagnants d'une partie.", ["scores.read"], z.object({ playId: id }), async ({ playId }) => db.playScore.findMany({ where: { playId }, select: { playerId: true, score: true, won: true } }));
  write("scores_record_play", "Enregistrer une partie avec joueurs existants et scores. Les gagnants suivent le sens de victoire enregistré sur le jeu.", ["journal.read", "journal.write", "scores.read", "scores.write", "players.read"], z.object({ requestId, gameId: id, play: historicalMcpPlaySchema }), async (tx, input) => {
    const game = found(await tx.game.findUnique({ where: { id: input.gameId }, select: { scoreDirection: true } }));
    const lines: { playerId: string; score: number | null }[] = [];
    for (const raw of input.play.lines) {
      const line = normalizeScoreLine(raw);
      const player = await tx.player.findUnique({ where: { nameKey: normalizePlayerName(line.name) }, select: { id: true } });
      if (!player) throw new Error("Joueur inconnu.");
      if (lines.some(existing => existing.playerId === player.id)) throw new Error("Joueur répété.");
      lines.push({ playerId: player.id, score: line.score });
    }
    const created = await createPlayWithScores({ ...input.play, gameId: input.gameId, playedAt: new Date(input.play.playedAt), direction: game.scoreDirection, lines }, tx);
    return { after: await tx.play.findUniqueOrThrow({ where: { id: created.id }, include: { scores: true } }) };
  });

  const player = async (tx: Tx, playerId: string) => found(await tx.player.findUnique({ where: { id: playerId }, select: { id: true, name: true, updatedAt: true } }));
  read("player_list", "Lister les joueurs du carnet avec une version par joueur.", ["players.read"], pagination, async input => {
    const result = page(await db.player.findMany({ ...cursor(input), select: { id: true, name: true, updatedAt: true } }), input.limit);
    return { ...result, items: result.items.map(stamp) };
  });
  write("player_add", "Ajouter ou retrouver un joueur par son prénom.", ["players.read", "players.write"], playerNameSchema.extend({ requestId }), async (tx, input) => {
    const created = await findOrCreatePlayer(input.name, tx);
    return { after: await player(tx, created.id) };
  });
  write("player_rename", "Renommer un joueur existant avec sa version.", ["players.read", "players.write"], playerNameSchema.extend({ requestId, playerId: id, version }), async (tx, input) => {
    const before = await player(tx, input.playerId);
    checkVersion(before, input.version);
    await renamePlayer(input.playerId, input.name, tx);
    return { before, after: await player(tx, input.playerId) };
  });

  const loan = async (tx: Tx, loanId: string) => found(await tx.loan.findUnique({ where: { id: loanId } }));
  read("loan_list", "Lister les prêts et leurs versions, actifs ou rendus.", ["loans.read"], pagination.extend({ activeOnly: z.boolean().default(true) }), async input => {
    const args = cursor(input);
    const result = page(await db.loan.findMany({ ...args, where: { ...args.where, ...(input.activeOnly ? { returnedAt: null } : {}) } }), input.limit);
    return { ...result, items: result.items.map(stamp) };
  });
  write("loan_lend", "Enregistrer un prêt à un joueur existant.", ["loans.read", "loans.write", "players.read"], lendGameSchema.extend({ requestId }), async (tx, input) => {
    if (!await tx.player.findUnique({ where: { nameKey: normalizePlayerName(input.borrowerName) }, select: { id: true } })) throw new Error("Joueur inconnu.");
    const created = await lendGame({ ...input, lentAt: new Date(input.lentAt) }, tx);
    return { after: await loan(tx, created.id) };
  });
  write("loan_return", "Marquer un prêt comme rendu, avec version.", ["loans.read", "loans.write"], returnLoanSchema.extend({ requestId, version }), async (tx, input) => {
    const before = await loan(tx, input.loanId);
    checkVersion(before, input.version);
    await returnLoan(input.loanId, input.note || null, tx);
    return { before, after: await loan(tx, input.loanId) };
  });

  read("wish_list", "Lister les envies du propriétaire.", ["wishes.read"], pagination, async input => {
    const args = cursor(input);
    return page(await db.wish.findMany({ ...args, where: { ...args.where, userId: ownerId }, select: { id: true, title: true, createdAt: true } }), input.limit);
  });
  write("wish_add", "Ajouter une envie sans doublon de titre normalisé.", ["wishes.read", "wishes.write"], z.object({ requestId, title: z.string().trim().min(1).max(150) }), async (tx, input) => ({ after: await saveWish(ownerId, input.title, tx) }));
}
