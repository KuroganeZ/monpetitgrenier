// Le bot de règles côté serveur : pose une question sur un jeu à Google
// Gemini (API Interactions, quota gratuit) en deux lectures — d'abord ses
// écrits en texte (règles maison, extraits du guide, aide de jeu), puis,
// s'ils ne suffisent pas, ses livrets PDF (et au besoin sa vidéo de règles
// YouTube) — ou lui demande un brouillon d'aide de jeu (lib/aid-draft.ts),
// et rend la réponse. SEUL module qui parle au fournisseur : pour en changer, c'est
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
//     8 h de vidéo par jour au plus sur le quota gratuit ;
//   - avec « stream: true », la réponse arrive en SSE (guide « Streaming
//     interactions ») : des événements step.delta dont le delta de type
//     texte porte un morceau, puis interaction.completed.

import "server-only";
import { logger } from "@/lib/logger";
import {
  AID_DRAFT_INSTRUCTION,
  buildAidDraftText,
  parseAidDraft,
  type AidCardId,
} from "@/lib/aid-draft";
import {
  BOT_MAX_RULEBOOKS,
  BOT_SYSTEM_INSTRUCTION,
  BOT_WRITTEN_INSTRUCTION,
  BOT_WRITTEN_ONLY_INSTRUCTION,
  buildQuestionText,
  extractAnswer,
  pickBotVideo,
  readStreamEvent,
  type BotTurn,
  type BotUsage,
  writtenVerdict,
  BOT_NOT_IN_GUIDE,
  parseTextModels,
  readOpenAIStreamEvent,
} from "@/lib/rules-bot";
import {
  contextOptions,
  contextSummary,
  isContextActive,
  parseContext,
} from "@/lib/rules-guide/context";
import { guideExcerpt, guideOverview } from "@/lib/rules-guide/bot-excerpt";
import type { PlayerAid } from "@/lib/validation/player-aid";
import { db } from "@/lib/db";
import { listGameVideos } from "@/server/game-videos";
import { listRulebooksForBot, readRulebookBytes } from "@/server/rulebooks";
import { BOT_MAX_PDF_BYTES } from "@/lib/validation/rulebook";
import { getRulesGuide } from "@/server/rules-guide";

// L'adresse de Google ; GEMINI_API_URL ne sert qu'à brancher un faux
// fournisseur pour essayer le bot sans clé ni quota.
const API =
  process.env.GEMINI_API_URL?.trim() || "https://generativelanguage.googleapis.com";
const API_REVISION = "2026-05-20";
/**
 * Deux modèles, dont les quotas gratuits s'additionnent (Google les compte
 * par modèle) : le rapide d'abord, et le second quand le premier répond
 * « quota atteint » (429). Réglables par GEMINI_MODEL / GEMINI_FALLBACK_MODEL.
 */
const DEFAULT_MODEL = "gemini-3.8-flash";
const DEFAULT_FALLBACK_MODEL = "gemini-4-hydrogen";

/** Les modèles à essayer, dans l'ordre, sans doublon. */
function models(): string[] {
  const primary = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  const fallback = process.env.GEMINI_FALLBACK_MODEL?.trim() || DEFAULT_FALLBACK_MODEL;
  return fallback === primary ? [primary] : [primary, fallback];
}
/** Google garde un fichier 48 h : on le renvoie un peu avant. */
const FILE_TTL_MS = 40 * 60 * 60 * 1000;

function apiKey(): string | null {
  return process.env.GEMINI_API_KEY?.trim() || null;
}

/**
 * freellmapi (ou tout serveur au format OpenAI), hébergé à côté de l'app :
 * s'il est réglé, c'est lui qui répond d'après les écrits (guide, règles
 * maison, aide de jeu) — le cas courant. Les livrets PDF et la vidéo
 * restent chez Gemini, qui seul sait les lire.
 *   RULES_BOT_TEXT_URL   : son adresse, jusqu'à /v1 ;
 *   RULES_BOT_TEXT_KEY   : sa clé d'API unifiée ;
 *   RULES_BOT_TEXT_MODEL : le ou les modèles, séparés par des virgules,
 *                          essayés dans l'ordre (« auto » par défaut).
 */
type TextProvider = { url: string; key: string; models: string[] };

function textProvider(): TextProvider | null {
  const url = process.env.RULES_BOT_TEXT_URL?.trim();
  const key = process.env.RULES_BOT_TEXT_KEY?.trim();
  if (!url || !key) return null;
  return {
    url: url.replace(/\/+$/, ""),
    key,
    models: parseTextModels(process.env.RULES_BOT_TEXT_MODEL),
  };
}

/** Le bot apparaît dès qu'un fournisseur est réglé (Gemini, ou freellmapi). */
export function isRulesBotConfigured(): boolean {
  return apiKey() !== null || textProvider() !== null;
}

/**
 * Ce que le bot a consommé aujourd'hui. Compté ici, en mémoire (l'app
 * tourne dans un seul conteneur) : Google ne dit pas ce qu'il reste du
 * quota gratuit, seulement quand il est dépassé (429). Repart de zéro au
 * redémarrage : c'est un repère, pas une comptabilité.
 *
 * Rangé sur globalThis : la route du bot et les pages peuvent charger ce
 * module chacune de leur côté, et doivent pourtant lire le même compteur.
 */
type Usage = { day: string; requests: number; videos: number; exhaustedAt: string | null };
const shared = globalThis as { __mpgBotUsage?: Usage };
const usage = (shared.__mpgBotUsage ??= {
  day: "",
  requests: 0,
  videos: 0,
  exhaustedAt: null,
});

/** Le jour et l'heure à Paris : le quota et l'affichage suivent ton fuseau. */
function parisNow(): { day: string; time: string } {
  const now = new Date();
  return {
    day: now.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" }),
    time: now.toLocaleTimeString("fr-FR", {
      timeZone: "Europe/Paris",
      hour: "2-digit",
      minute: "2-digit",
    }),
  };
}

function todayUsage() {
  const { day } = parisNow();
  if (usage.day !== day) {
    usage.day = day;
    usage.requests = 0;
    usage.videos = 0;
    usage.exhaustedAt = null;
  }
  return usage;
}

/** Une demande part chez le fournisseur. */
function countRequest(withVideo: boolean) {
  const u = todayUsage();
  u.requests++;
  if (withVideo) u.videos++;
}

/** Le plafond du jour qu'on s'est fixé (BOT_DAILY_LIMIT), s'il y en a un. */
function dailyLimit(): number | null {
  const n = Number(process.env.BOT_DAILY_LIMIT);
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** L'état du quota, pour l'écran du bot. */
export function getBotUsage(): BotUsage {
  const u = todayUsage();
  return {
    requests: u.requests,
    videos: u.videos,
    limit: dailyLimit(),
    exhaustedAt: u.exhaustedAt,
  };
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
    /** « text » : freellmapi (écrits) ; sinon Gemini. */
    readonly stage: "upload" | "answer" | "text",
    readonly status: number,
    /** Début du message d'erreur de Google, pour le journal. */
    readonly detail = "",
  ) {
    super(`rules-bot ${stage} ${status}`);
  }
}

/** L'erreur d'une réponse refusée, avec le début de son message. */
async function failure(stage: BotError["stage"], res: Response): Promise<BotError> {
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
    // Trop lourd pour Gemini, même compressé : on le saute plutôt que de
    // faire échouer toute la demande (la vidéo prend le relais s'il était
    // seul).
    if (bytes.byteLength > BOT_MAX_PDF_BYTES) {
      logger.info("livret trop lourd pour le bot", { rulebookId: book.id });
      continue;
    }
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

type GenerateInput = {
  key: string;
  system: string;
  sources: Sources;
  text: string;
  timeoutMs: number;
};

/**
 * Envoie les sources et un texte au modèle ; rend la réponse HTTP. Si le
 * quota du premier modèle est atteint (429), la même demande part vers le
 * second.
 */
async function callModel(input: GenerateInput, stream: boolean): Promise<Response> {
  const chain = models();
  for (let i = 0; ; i++) {
    countRequest(input.sources.videoTitle !== null);
    const res = await fetch(`${API}/v1beta/interactions`, {
      method: "POST",
      headers: {
        "x-goog-api-key": input.key,
        "Content-Type": "application/json",
        "Api-Revision": API_REVISION,
      },
      body: JSON.stringify({
        model: chain[i],
        system_instruction: input.system,
        // Rien n'est conservé chez le fournisseur entre deux demandes.
        store: false,
        input: [...input.sources.parts, { type: "text", text: input.text }],
        ...(stream ? { stream: true } : {}),
      }),
      signal: AbortSignal.timeout(input.timeoutMs),
    });
    if (res.status === 429 && i < chain.length - 1) {
      logger.info("rules-bot-fallback", { from: chain[i], to: chain[i + 1] });
      continue;
    }
    if (!res.ok) {
      // Un fichier expiré ou refusé : on oublie les adresses pour les
      // renvoyer à la prochaine demande.
      if (res.status === 400 || res.status === 403 || res.status === 404) {
        for (const id of input.sources.rulebookIds) uploaded.delete(id);
      }
      throw await failure("answer", res);
    }
    // La demande est passée : le quota n'est plus à sec.
    todayUsage().exhaustedAt = null;
    return res;
  }
}

/** Envoie les sources et un texte au modèle ; rend le texte de sa réponse. */
async function generate(input: GenerateInput): Promise<string | null> {
  const res = await callModel(input, false);
  return extractAnswer(await res.json());
}

/**
 * La même demande, mais la réponse arrive au fil de l'eau : un flux de
 * texte (UTF-8) à renvoyer tel quel au navigateur. Si aucun morceau n'est
 * passé mais que l'événement final porte la réponse, on l'envoie d'un bloc.
 */
async function generateStream(input: GenerateInput): Promise<ReadableStream<Uint8Array>> {
  const res = await callModel(input, true);
  if (!res.body) throw new BotError("answer", 0);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = "";
  let sent = false;
  let final: string | null = null;

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        // On lit jusqu'à avoir un morceau à donner, ou la fin du flux.
        for (;;) {
          const { done, value } = await reader.read();
          if (done) {
            if (!sent && final) controller.enqueue(encoder.encode(final));
            controller.close();
            return;
          }
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() ?? "";
          let chunk = "";
          for (const line of lines) {
            if (!line.startsWith("data:")) continue;
            const event = readStreamEvent(line.slice(5).trim());
            if (event.delta) chunk += event.delta;
            if (event.final) final = event.final;
          }
          if (chunk) {
            sent = true;
            controller.enqueue(encoder.encode(chunk));
            return;
          }
        }
      } catch (err) {
        // Coupure en cours de réponse : ce qui est arrivé reste affiché.
        logger.error("generateStream", { err });
        controller.close();
      }
    },
    cancel() {
      void reader.cancel();
    },
  });
}

/** Le message à montrer quand le fournisseur a refusé ou n'a pas répondu. */
function explainFailure(where: string, err: unknown, hadVideo: boolean): string {
  const status = err instanceof BotError ? err.status : 0;
  const detail = err instanceof BotError ? err.detail : "";
  logger.error(where, { err, status, detail });
  // freellmapi : ses réglages, pas ceux de Google.
  if (err instanceof BotError && err.stage === "text") {
    if (status === 0) return "freellmapi est injoignable. Vérifie RULES_BOT_TEXT_URL et qu'il tourne.";
    if (status === 401 || status === 403) return "freellmapi refuse la clé. Vérifie RULES_BOT_TEXT_KEY.";
    if (status === 404) return "freellmapi ne connaît pas ce modèle. Vérifie RULES_BOT_TEXT_MODEL.";
    if (status === 429) return "Les quotas gratuits de freellmapi sont épuisés. Réessaie plus tard.";
    if (err.name === "TimeoutError") return "Le bot met trop de temps à répondre. Réessaie.";
    return "freellmapi n'a pas pu répondre pour l'instant. Réessaie dans un moment.";
  }
  if (status === 429) {
    todayUsage().exhaustedAt = parisNow().time;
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
  "Ajoute d'abord un guide des règles, un livret (PDF) ou une vidéo de règles à ce jeu.";

/**
 * Les écrits chez freellmapi (format OpenAI) : la même consigne et le même
 * texte qu'à Gemini, en flux. Le modèle suivant de la liste prend le relais
 * quand le précédent est saturé (429), indisponible (5xx) ou inconnu (404).
 */
async function generateTextStream(
  provider: TextProvider,
  input: GenerateInput,
): Promise<ReadableStream<Uint8Array>> {
  let res: Response | null = null;
  for (let i = 0; i < provider.models.length; i++) {
    countRequest(false);
    try {
      res = await fetch(`${provider.url}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${provider.key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: provider.models[i],
          stream: true,
          messages: [
            { role: "system", content: input.system },
            { role: "user", content: input.text },
          ],
        }),
        signal: AbortSignal.timeout(input.timeoutMs),
      });
    } catch (err) {
      if (err instanceof Error && err.name === "TimeoutError") throw err;
      throw new BotError("text", 0, err instanceof Error ? err.message : "");
    }
    const retry = res.status === 429 || res.status === 404 || res.status >= 500;
    if (!res.ok && retry && i < provider.models.length - 1) {
      logger.info("rules-bot-text-fallback", { from: provider.models[i], to: provider.models[i + 1] });
      continue;
    }
    if (!res.ok) throw await failure("text", res);
    break;
  }
  if (!res?.body) throw new BotError("text", 0, "réponse vide");
  todayUsage().exhaustedAt = null;

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = "";
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) {
            controller.close();
            return;
          }
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() ?? "";
          let chunk = "";
          for (const line of lines) {
            if (!line.startsWith("data:")) continue;
            const event = readOpenAIStreamEvent(line.slice(5).trim());
            if (event.delta) chunk += event.delta;
          }
          if (chunk) {
            controller.enqueue(encoder.encode(chunk));
            return;
          }
        }
      } catch (err) {
        logger.error("generateTextStream", { err });
        controller.close();
      }
    },
    cancel() {
      void reader.cancel();
    },
  });
}

/** Un flux qui ne contient qu'un texte fixe (réponse de l'app, pas du fournisseur). */
function textStream(text: string): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(text));
      controller.close();
    },
  });
}

export type BotStream =
  | { ok: true; stream: ReadableStream<Uint8Array> }
  | { ok: false; error: string };

/**
 * Première lecture : la réponse de Griotte d'après les seuls écrits. On lit
 * le début du flux pour savoir si elle demande le livret ; si oui, on
 * l'abandonne (null), sinon on rend un flux qui redonne ce début puis la
 * suite.
 */
async function answerFromWritten(
  input: GenerateInput,
  generate: (input: GenerateInput) => Promise<ReadableStream<Uint8Array>> = generateStream,
): Promise<ReadableStream<Uint8Array> | null> {
  const stream = await generate(input);
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  const head: Uint8Array[] = [];
  let soFar = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (value) {
      head.push(value);
      soFar += decoder.decode(value, { stream: true });
    }
    const verdict = writtenVerdict(soFar, done);
    if (verdict === "rulebook") {
      void reader.cancel();
      return null;
    }
    if (verdict === "answer") {
      return new ReadableStream<Uint8Array>({
        start(controller) {
          for (const chunk of head) controller.enqueue(chunk);
          if (done) controller.close();
        },
        async pull(controller) {
          const next = await reader.read();
          if (next.done) controller.close();
          else controller.enqueue(next.value);
        },
        cancel() {
          void reader.cancel();
        },
      });
    }
  }
}

/**
 * Pose une question sur un jeu ; la réponse arrive au fil de l'eau.
 *   1. Sans vidéo demandée, Griotte lit d'abord les écrits du jeu en texte
 *      (règles maison, extraits utiles du guide des règles, aide de jeu) :
 *      rapide, et léger pour le quota.
 *   2. S'ils ne suffisent pas, ou si la vidéo est demandée : ses livrets
 *      (et ceux de ses extensions), et sa vidéo de règles si `withVideo`,
 *      ou s'il n'a aucun livret. Guide d'abord : quand le jeu a un guide
 *      des règles, cette lecture lourde ne part que sur demande
 *      (`withRulebook`) ; sinon Griotte répond BOT_NOT_IN_GUIDE.
 * La partie réglée pour ce jeu (cookie) accompagne la question.
 */
export async function askRulesBot(input: {
  gameId: string;
  question: string;
  history: BotTurn[];
  withVideo?: boolean;
  /** Seconde lecture demandée (« Chercher dans le livret »). */
  withRulebook?: boolean;
  /** Le cookie de la partie réglée pour ce jeu, tel quel (lu par la route). */
  partyCookie?: string;
}): Promise<BotStream> {
  const key = apiKey();
  const text = textProvider();
  if (!key && !text) return { ok: false, error: "Le bot de règles n'est pas configuré." };
  // Les écrits : freellmapi s'il est réglé, sinon Gemini.
  const fromWritten = text
    ? (request: GenerateInput) => generateTextStream(text, request)
    : generateStream;
  const limit = dailyLimit();
  if (limit != null && todayUsage().requests >= limit) {
    return {
      ok: false,
      error: `Le plafond du jour (${limit} demandes) est atteint. Il repart demain.`,
    };
  }

  const game = await db.game.findUnique({
    where: { id: input.gameId },
    select: { name: true, rules: true, playerAid: { select: { content: true } } },
  });
  if (!game) return { ok: false, error: "Jeu introuvable." };
  const aid = game.playerAid ? JSON.stringify(game.playerAid.content) : null;

  let hadVideo = false;
  try {
    const stored = await getRulesGuide(input.gameId);
    // La partie réglée (joueurs, mode, modules) : Griotte répond pour elle.
    const party = stored ? parseContext(input.partyCookie, contextOptions(stored.guide)) : null;
    const partie =
      stored && party && isContextActive(party) ? contextSummary(party, contextOptions(stored.guide)) : null;

    // 1. Les écrits seuls, si le jeu en a et qu'on n'a demandé ni la vidéo
    //    ni le livret.
    if (!input.withVideo && !input.withRulebook) {
      const [books, videos] = await Promise.all([
        listRulebooksForBot(input.gameId, 1),
        listGameVideos(input.gameId),
      ]);
      // Sans livret ni vidéo, rien derrière les écrits : Griotte répond
      // d'après eux, sans passer la main.
      const writtenOnly = books.length === 0 && pickBotVideo(videos) === null;
      const previous =
        [...input.history].reverse().find((t) => t.role === "user")?.text ?? null;
      const guide = stored ? guideExcerpt(stored.guide, input.question, previous) : null;
      // Pas de fiche trouvée : le guide en bref, pour savoir au moins ce
      // qu'il couvre (et ne pas filer au livret pour une question vague).
      const overview = stored && !guide ? guideOverview(stored.guide) : null;
      if (guide || overview || aid || game.rules?.trim()) {
        const request = {
          key: key ?? "",
          system: writtenOnly ? BOT_WRITTEN_ONLY_INSTRUCTION : BOT_WRITTEN_INSTRUCTION,
          sources: { parts: [], rulebookIds: [], rulebookTitles: [], videoTitle: null },
          text: buildQuestionText({
            gameName: game.name,
            rulebookTitles: [],
            houseRules: game.rules,
            guide,
            overview,
            aid,
            history: input.history,
            question: input.question,
            partie,
          }),
          timeoutMs: 60_000,
        };
        if (writtenOnly) return { ok: true, stream: await fromWritten(request) };
        const stream = await answerFromWritten(request, fromWritten);
        if (stream) return { ok: true, stream };
        // Guide d'abord : avec un guide, le livret ne s'ouvre que sur
        // demande. L'écran propose alors « Chercher dans le livret ».
        if (stored) return { ok: true, stream: textStream(BOT_NOT_IN_GUIDE) };
      }
    }

    // 2. Les livrets (et la vidéo) : Gemini seul sait les lire.
    if (!key) {
      return {
        ok: false,
        error: "Lire le livret ou la vidéo passe par Gemini : ajoute GEMINI_API_KEY.",
      };
    }
    const sources = await gatherSources(key, input.gameId, input.withVideo ?? false);
    if (sources.parts.length === 0) return { ok: false, error: NO_SOURCE };
    hadVideo = sources.videoTitle !== null;

    const stream = await generateStream({
      key,
      system: BOT_SYSTEM_INSTRUCTION,
      sources,
      text: buildQuestionText({
        gameName: game.name,
        rulebookTitles: sources.rulebookTitles,
        videoTitle: sources.videoTitle,
        houseRules: game.rules,
        aid,
        history: input.history,
        question: input.question,
        partie,
      }),
      // Une vidéo est bien plus longue à lire qu'un livret.
      timeoutMs: hadVideo ? 180_000 : 90_000,
    });
    return { ok: true, stream };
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
 * Avec `card`, le bot ne rédige que cette fiche (« refais le score »).
 */
export async function draftPlayerAid(
  gameId: string,
  card?: AidCardId,
): Promise<AidDraftResult> {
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
        card,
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
