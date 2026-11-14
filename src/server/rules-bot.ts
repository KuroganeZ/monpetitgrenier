// Le bot de règles côté serveur : envoie les livrets d'un jeu et une
// question à Google Gemini (API Interactions, quota gratuit) et rend la
// réponse. SEUL module qui parle au fournisseur : pour en changer, c'est
// ce fichier qu'on réécrit (l'écran et lib/rules-bot.ts ne bougent pas).
//
// Réservé au propriétaire (vérifié par la Server Action) : les conditions
// de Google n'autorisent pas le quota gratuit pour une application mise à
// disposition d'utilisateurs en Europe. Pas d'accès invité.
//
// Doc lue le 2026-11-14 : aistudio.google.com/docs (interactions, files).
//   - POST /v1beta/interactions, clé dans l'en-tête x-goog-api-key ;
//   - un PDF se joint par { type: "document", uri, mime_type } après un
//     envoi « resumable » sur /upload/v1beta/files (gardé 48 h, 50 Mo max).

import "server-only";
import { logger } from "@/lib/logger";
import {
  BOT_MAX_RULEBOOKS,
  BOT_SYSTEM_INSTRUCTION,
  buildQuestionText,
  extractAnswer,
  type BotTurn,
} from "@/lib/rules-bot";
import { db } from "@/lib/db";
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

export type BotAnswer =
  | { ok: true; answer: string; rulebookCount: number }
  | { ok: false; error: string };

/**
 * Pose une question sur un jeu. Joint ses livrets (et ceux de ses
 * extensions), ses règles maison et son aide de jeu.
 */
export async function askRulesBot(input: {
  gameId: string;
  question: string;
  history: BotTurn[];
}): Promise<BotAnswer> {
  const key = apiKey();
  if (!key) return { ok: false, error: "Le bot de règles n'est pas configuré." };

  const [game, books] = await Promise.all([
    db.game.findUnique({
      where: { id: input.gameId },
      select: { name: true, rules: true, playerAid: { select: { content: true } } },
    }),
    listRulebooksForBot(input.gameId, BOT_MAX_RULEBOOKS),
  ]);
  if (!game) return { ok: false, error: "Jeu introuvable." };
  if (books.length === 0) {
    return { ok: false, error: "Ajoute d'abord un livret de règles (PDF) à ce jeu." };
  }

  try {
    const documents: { type: "document"; uri: string; mime_type: string }[] = [];
    const titles: string[] = [];
    for (const book of books) {
      const bytes = await readRulebookBytes(book.storedName);
      if (!bytes) continue;
      documents.push({
        type: "document",
        uri: await uploadPdf(key, book.id, bytes),
        mime_type: "application/pdf",
      });
      titles.push(book.gameId === input.gameId ? book.title : `${book.game.name} — ${book.title}`);
    }
    if (documents.length === 0) {
      return { ok: false, error: "Le fichier du livret est introuvable sur le serveur." };
    }

    const res = await fetch(`${API}/v1beta/interactions`, {
      method: "POST",
      headers: {
        "x-goog-api-key": key,
        "Content-Type": "application/json",
        "Api-Revision": API_REVISION,
      },
      body: JSON.stringify({
        model: process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL,
        system_instruction: BOT_SYSTEM_INSTRUCTION,
        // Rien n'est conservé chez le fournisseur entre deux questions.
        store: false,
        input: [
          ...documents,
          {
            type: "text",
            text: buildQuestionText({
              gameName: game.name,
              rulebookTitles: titles,
              houseRules: game.rules,
              aid: game.playerAid ? JSON.stringify(game.playerAid.content) : null,
              history: input.history,
              question: input.question,
            }),
          },
        ],
      }),
      signal: AbortSignal.timeout(90_000),
    });

    if (!res.ok) {
      // Un fichier expiré ou refusé : on oublie les adresses pour les
      // renvoyer à la prochaine question.
      if (res.status === 400 || res.status === 403 || res.status === 404) {
        for (const book of books) uploaded.delete(book.id);
      }
      throw await failure("answer", res);
    }
    const answer = extractAnswer(await res.json());
    if (!answer) return { ok: false, error: "Le bot n'a pas su répondre. Reformule ta question." };
    return { ok: true, answer, rulebookCount: documents.length };
  } catch (err) {
    const status = err instanceof BotError ? err.status : 0;
    const detail = err instanceof BotError ? err.detail : "";
    logger.error("askRulesBot", { err, status, detail });
    if (status === 429) {
      return { ok: false, error: "Le quota gratuit du bot est atteint. Réessaie dans une minute." };
    }
    // Une clé invalide revient en 400 « API key not valid », pas en 401.
    if (status === 401 || status === 403 || /api.?key/i.test(detail)) {
      return { ok: false, error: "La clé du bot est refusée par Google. Vérifie GEMINI_API_KEY." };
    }
    // Le modèle gratuit est parfois saturé : c'est passager.
    if (status === 503 || status === 500) {
      return { ok: false, error: "Google est surchargé pour l'instant. Réessaie dans un moment." };
    }
    if (err instanceof Error && err.name === "TimeoutError") {
      return { ok: false, error: "Le bot met trop de temps à répondre. Réessaie." };
    }
    return { ok: false, error: "Le bot est injoignable pour l'instant." };
  }
}
