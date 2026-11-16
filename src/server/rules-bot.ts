// Le bot de règles côté serveur : envoie les livrets d'un jeu (et, au
// besoin, sa vidéo de règles YouTube) à Google Gemini (API Interactions,
// quota gratuit), avec une question — ou la demande d'un brouillon d'aide
// de jeu (lib/aid-draft.ts) — et rend la réponse. SEUL module qui parle au fournisseur : pour en changer, c'est
// ce fichier qu'on réécrit (l'écran et lib/rules-bot.ts ne bougent pas).
//
// Réservé au propriétaire (vérifié par la Server Action) : les conditions
// de Google n'autorisent pas le quota gratuit pour une application mise à
// disposition d'utilisateurs en Europe. Pas d'accès invité.
//
// Doc lue le 2026-11-14 : aistudio.google.com/docs (interactions, files).
//   - POST /v1beta/interactions, clé dans l'en-tête x-goog-api-key ;
//   - un PDF se joint par { type: "document", uri, mime_type } après un
//     envoi « resumable » sur /upload/v1beta/files (gardé 48 h, 50 Mo max) ;
//   - une vidéo YouTube publique se joint par { type: "video", uri } avec
//     son adresse youtube.com/watch?v=… (guide « Video understanding » de
//     l'API Interactions) : rien à télécharger. Une seule par demande, et
//     8 h de vidéo par jour au plus sur le quota gratuit.

import "server-only";
import { logger } from "@/lib/logger";
import {
  AID_DRAFT_INSTRUCTION,
  buildAidDraftText,
  parseAidDraft,
} from "@/lib/aid-draft";
import {
  BOT_MAX_RULEBOOKS,
  BOT_SYSTEM_INSTRUCTION,
  buildQuestionText,
  extractAnswer,
  pickBotVideo,
  type BotTurn,
} from "@/lib/rules-bot";
import type { PlayerAid } from "@/lib/validation/player-aid";
import { db } from "@/lib/db";
import { listGameVideos } from "@/server/game-videos";
import { listRulebooksForBot, readRulebookBytes } from "@/server/rulebooks";

const API = "https://generativelanguage.googleapis.com";
const API_REVISION = "2026-05-20";
/** Le meilleur modèle du quota gratuit à la date de la doc ; réglable. */
const DEFAULT_MODEL = "gemini-4-hydrogen";
/** Google garde un fichier 48 h : on le renvoie un peu avant. */
const FILE_TTL_MS = 40 * 60 * 60 * 1000;

function apiKey(): string | null {
  return process.env.GEMINI_API_KEY?.trim() || null;
}

/** Le bot n'apparaît que si une clé est configurée (GEMINI_API_KEY). */
export function isRulesBotConfigured(): boolean {
  return apiKey() !== null;
}

/** Livret → adresse du fichier chez Google, tant qu'il y est gardé. */
const uploaded = new Map<string, { uri: string; expires: number }>();

/** Envoie un PDF chez Google (ou reprend son adresse encore valable). */
async function uploadPdf(key: string, rulebookId: string, bytes: Buffer): Promise<string> {
  const cached = uploaded.get(rulebookId);
  if (cached && cached.expires > Date.now()) return cached.uri;

  const start = await fetch(`${API}/upload/v1beta/files`, {
    method: "POST",
    headers: {
      "x-goog-api-key": key,
      "X-Goog-Upload-Protocol": "resumable",
      "X-Goog-Upload-Command": "start",
      "X-Goog-Upload-Header-Content-Length": String(bytes.byteLength),
      "X-Goog-Upload-Header-Content-Type": "application/pdf",
      "Content-Type": "application/json",
    },
    // Nom neutre : rien de personnel ne part dans les métadonnées.
    body: JSON.stringify({ file: { display_name: "livret-de-regles" } }),
  });
  const uploadUrl = start.headers.get("x-goog-upload-url");
  if (!start.ok || !uploadUrl) throw await failure("upload", start);

  const sent = await fetch(uploadUrl, {
    method: "POST",
    headers: {
      "Content-Length": String(bytes.byteLength),
      "X-Goog-Upload-Offset": "0",
      "X-Goog-Upload-Command": "upload, finalize",
    },
    body: new Uint8Array(bytes),
  });
  if (!sent.ok) throw await failure("upload", sent);
  let file = ((await sent.json()) as { file?: GeminiFile }).file;

  // Un gros PDF est d'abord « en traitement » : on attend qu'il soit prêt.
  for (let i = 0; file?.state === "PROCESSING" && i < 15; i++) {
    await new Promise((r) => setTimeout(r, 1500));
    const check = await fetch(`${API}/v1beta/${file.name}`, {
      headers: { "x-goog-api-key": key },
    });
    if (!check.ok) throw await failure("upload", check);
    file = (await check.json()) as GeminiFile;
  }
  if (!file?.uri || file.state === "FAILED" || file.state === "PROCESSING") {
    throw new BotError("upload", 0);
  }
  uploaded.set(rulebookId, { uri: file.uri, expires: Date.now() + FILE_TTL_MS });
  return file.uri;
}

type GeminiFile = { name?: string; uri?: string; state?: string };

class BotError extends Error {
  constructor(
    readonly stage: "upload" | "answer",
    readonly status: number,
    /** Début du message d'erreur de Google, pour le journal. */
    readonly detail = "",
  ) {
    super(`rules-bot ${stage} ${status}`);
  }
}

/** L'erreur d'une réponse refusée, avec le début de son message. */
async function failure(stage: "upload" | "answer", res: Response): Promise<BotError> {
  const detail = (await res.text().catch(() => "")).slice(0, 300);
  return new BotError(stage, res.status, detail);
}

/** Une pièce jointe à la demande : un PDF envoyé, ou une vidéo YouTube. */
type SourcePart =
  | { type: "document"; uri: string; mime_type: string }
  | { type: "video"; uri: string };

type Sources = {
  parts: SourcePart[];
  /** Les livrets joints (ceux du jeu, puis de ses extensions). */
  rulebookIds: string[];
  rulebookTitles: string[];
  /** Le titre de la vidéo jointe, ou null. */
  videoTitle: string | null;
};

/**
 * Rassemble ce que le bot va lire : les livrets du jeu et de ses
 * extensions, puis sa vidéo de règles si on la demande — ou d'office
 * quand il n'y a aucun livret.
 */
async function gatherSources(
  key: string,
  gameId: string,
  withVideo: boolean,
): Promise<Sources> {
  const [books, videos] = await Promise.all([
    listRulebooksForBot(gameId, BOT_MAX_RULEBOOKS),
    listGameVideos(gameId),
  ]);
  const sources: Sources = {
    parts: [],
    rulebookIds: [],
    rulebookTitles: [],
    videoTitle: null,
  };
  for (const book of books) {
    const bytes = await readRulebookBytes(book.storedName);
    if (!bytes) continue;
    sources.parts.push({
      type: "document",
      uri: await uploadPdf(key, book.id, bytes),
      mime_type: "application/pdf",
    });
    sources.rulebookIds.push(book.id);
    sources.rulebookTitles.push(
      book.gameId === gameId ? book.title : `${book.game.name} — ${book.title}`,
    );
  }
  const video = pickBotVideo(videos);
  if (video && (withVideo || sources.parts.length === 0)) {
    sources.parts.push({ type: "video", uri: video.url });
    sources.videoTitle = video.title;
  }
  return sources;
}

/** Envoie les sources et un texte au modèle ; rend le texte de sa réponse. */
async function generate(input: {
  key: string;
  system: string;
  sources: Sources;
  text: string;
  timeoutMs: number;
}): Promise<string | null> {
  const res = await fetch(`${API}/v1beta/interactions`, {
    method: "POST",
    headers: {
      "x-goog-api-key": input.key,
      "Content-Type": "application/json",
      "Api-Revision": API_REVISION,
    },
    body: JSON.stringify({
      model: process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL,
      system_instruction: input.system,
      // Rien n'est conservé chez le fournisseur entre deux demandes.
      store: false,
      input: [...input.sources.parts, { type: "text", text: input.text }],
    }),
    signal: AbortSignal.timeout(input.timeoutMs),
  });
  if (!res.ok) {
    // Un fichier expiré ou refusé : on oublie les adresses pour les
    // renvoyer à la prochaine demande.
    if (res.status === 400 || res.status === 403 || res.status === 404) {
      for (const id of input.sources.rulebookIds) uploaded.delete(id);
    }
    throw await failure("answer", res);
  }
  return extractAnswer(await res.json());
}

/** Le message à montrer quand le fournisseur a refusé ou n'a pas répondu. */
function explainFailure(where: string, err: unknown, hadVideo: boolean): string {
  const status = err instanceof BotError ? err.status : 0;
  const detail = err instanceof BotError ? err.detail : "";
  logger.error(where, { err, status, detail });
  if (status === 429) {
    return "Le quota gratuit du bot est atteint. Réessaie dans une minute.";
  }
  // Une clé invalide revient en 400 « API key not valid », pas en 401.
  if (status === 401 || status === 403 || /api.?key/i.test(detail)) {
    return "La clé du bot est refusée par Google. Vérifie GEMINI_API_KEY.";
  }
  // Une vidéo privée, supprimée ou trop longue est refusée en 400.
  if (status === 400 && hadVideo) {
    return "Google n'a pas pu lire la vidéo (elle doit être publique). Réessaie sans la vidéo.";
  }
  // Le modèle gratuit est parfois saturé : c'est passager.
  if (status === 503 || status === 500) {
    return "Google est surchargé pour l'instant. Réessaie dans un moment.";
  }
  if (err instanceof Error && err.name === "TimeoutError") {
    return "Le bot met trop de temps à répondre. Réessaie.";
  }
  return "Le bot est injoignable pour l'instant.";
}

const NO_SOURCE =
  "Ajoute d'abord un livret de règles (PDF) ou une vidéo de règles à ce jeu.";

export type BotAnswer =
  | { ok: true; answer: string; rulebookCount: number; usedVideo: boolean }
  | { ok: false; error: string };

/**
 * Pose une question sur un jeu. Joint ses livrets (et ceux de ses
 * extensions), ses règles maison et son aide de jeu — et sa vidéo de
 * règles si `withVideo`, ou s'il n'a aucun livret.
 */
export async function askRulesBot(input: {
  gameId: string;
  question: string;
  history: BotTurn[];
  withVideo?: boolean;
}): Promise<BotAnswer> {
  const key = apiKey();
  if (!key) return { ok: false, error: "Le bot de règles n'est pas configuré." };

  const game = await db.game.findUnique({
    where: { id: input.gameId },
    select: { name: true, rules: true, playerAid: { select: { content: true } } },
  });
  if (!game) return { ok: false, error: "Jeu introuvable." };

  let hadVideo = false;
  try {
    const sources = await gatherSources(key, input.gameId, input.withVideo ?? false);
    if (sources.parts.length === 0) return { ok: false, error: NO_SOURCE };
    hadVideo = sources.videoTitle !== null;

    const answer = await generate({
      key,
      system: BOT_SYSTEM_INSTRUCTION,
      sources,
      text: buildQuestionText({
        gameName: game.name,
        rulebookTitles: sources.rulebookTitles,
        videoTitle: sources.videoTitle,
        houseRules: game.rules,
        aid: game.playerAid ? JSON.stringify(game.playerAid.content) : null,
        history: input.history,
        question: input.question,
      }),
      // Une vidéo est bien plus longue à lire qu'un livret.
      timeoutMs: hadVideo ? 180_000 : 90_000,
    });
    if (!answer) return { ok: false, error: "Le bot n'a pas su répondre. Reformule ta question." };
    return {
      ok: true,
      answer,
      rulebookCount: sources.rulebookIds.length,
      usedVideo: hadVideo,
    };
  } catch (err) {
    return { ok: false, error: explainFailure("askRulesBot", err, hadVideo) };
  }
}

export type AidDraftResult =
  | { ok: true; draft: PlayerAid; source: "livret" | "video" }
  | { ok: false; error: string };

/**
 * Fait rédiger un brouillon d'aide de jeu d'après les livrets du jeu — ou
 * d'après sa vidéo de règles s'il n'a aucun livret. Rien n'est enregistré :
 * le brouillon remplit l'éditeur, qui le fait relire (cf. lib/aid-draft.ts).
 */
export async function draftPlayerAid(gameId: string): Promise<AidDraftResult> {
  const key = apiKey();
  if (!key) return { ok: false, error: "Le bot de règles n'est pas configuré." };

  const game = await db.game.findUnique({
    where: { id: gameId },
    select: { name: true },
  });
  if (!game) return { ok: false, error: "Jeu introuvable." };

  let hadVideo = false;
  try {
    // La vidéo ne sert ici que faute de livret : le livret fait autorité.
    const sources = await gatherSources(key, gameId, false);
    if (sources.parts.length === 0) return { ok: false, error: NO_SOURCE };
    hadVideo = sources.videoTitle !== null;

    const answer = await generate({
      key,
      system: AID_DRAFT_INSTRUCTION,
      sources,
      text: buildAidDraftText({
        gameName: game.name,
        sourceTitles: hadVideo ? [sources.videoTitle!] : sources.rulebookTitles,
      }),
      // Lire tout un livret et rédiger huit fiches prend du temps.
      timeoutMs: 180_000,
    });
    const draft = answer ? parseAidDraft(answer) : null;
    if (!draft) {
      return {
        ok: false,
        error: "Le bot n'a pas rendu une aide lisible. Réessaie.",
      };
    }
    return { ok: true, draft, source: hadVideo ? "video" : "livret" };
  } catch (err) {
    return { ok: false, error: explainFailure("draftPlayerAid", err, hadVideo) };
  }
}
