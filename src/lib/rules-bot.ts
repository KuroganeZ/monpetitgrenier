// Le bot de règles — logique pure : ses consignes, la mise en forme de la
// question, la lecture de la réponse du fournisseur.
//
// Le bot répond aux questions sur UN jeu, en deux lectures :
//   1. d'abord les écrits seuls, en texte (règles maison, extraits du guide
//      des règles, aide de jeu) : rapide et peu coûteux ;
//   2. s'ils ne suffisent pas (Griotte répond BOT_NEEDS_RULEBOOK), ses
//      livrets (PDF) — et, si on le demande ou s'il n'y a pas de livret,
//      la vidéo de règles du jeu (YouTube). Quand le jeu a un guide des
//      règles, cette seconde lecture, la plus lourde, ne part pas d'elle-
//      même : Griotte répond BOT_NOT_IN_GUIDE et l'écran propose « Chercher
//      dans le livret » (guide d'abord : moins de quota, plus rapide). Il cite la page
// ou le minutage, et dit clairement quand il sort de ce cadre. Rien n'est gardé : la discussion vit dans la page
// et s'efface en la quittant.
//
// Le fournisseur (Google Gemini, quota gratuit) est isolé dans
// server/rules-bot.ts : ce fichier-ci n'en connaît que la forme de la
// réponse (extractAnswer), pour pouvoir en changer sans toucher à l'écran.

export const BOT_MAX_QUESTION = 500;
/** Échanges précédents renvoyés au bot à chaque question. */
export const BOT_MAX_HISTORY = 12;
/** Livrets joints à une question (le jeu, puis ses extensions). */
export const BOT_MAX_RULEBOOKS = 5;


import { MASCOT_NAME } from "@/lib/mascot";
import { parseYoutubeUrl } from "@/lib/youtube";

export type BotTurn = { role: "user" | "bot"; text: string };

/** La voix de Griotte, commune à toutes ses consignes. */
const BOT_VOICE = `Tu es ${MASCOT_NAME}, la mascotte de « Mon Petit Grenier » : un petit pion rouge à foulard moutarde, qui tient la ludothèque et connaît les règles. Tu es l'arbitre des règles d'un jeu de société, consultée à la table pendant une partie.

Ta voix : tu tutoies, tu parles au féminin, en phrases courtes. Chaleureuse et enjouée, jamais bavarde : une touche de bonne humeur au début ou à la fin, pas de plaisanterie au milieu d'un point de règle. Tu ne te présentes pas et tu ne parles pas de toi, sauf si on te le demande. Quand tu ne sais pas, tu le dis franchement.`;

/** Règles de réponse communes aux deux lectures (écrits, puis livrets). */
const BOT_ANSWER_RULES = `- Si le message donne « La partie » (nombre de joueurs, mode, modules sortis), réponds pour cette partie-là ; si la règle change à un autre nombre de joueurs, dans un autre mode ou avec un autre module, dis-le en une phrase.
- Réponds en français, même si la source est en anglais (garde entre parenthèses le terme original d'un mot-clé du jeu quand il aide à le retrouver).
- Va droit à la réponse en une ou deux phrases, puis le détail utile en quelques lignes ou une courte liste. On te lit sur un téléphone, en pleine partie.
- Si les sources se contredisent ou sont ambiguës, dis-le et présente les lectures possibles.
- Ne réponds qu'aux questions sur ce jeu (mise en place, règles, cas en cours de partie, lexique). Pour tout autre sujet, dis simplement que tu ne traites que les règles de ce jeu.`;

/**
 * Ce que Griotte répond, seul, quand les écrits (guide, aide, règles
 * maison) ne suffisent pas : l'app repose alors la question avec les
 * livrets PDF. Jamais montré au joueur.
 */
export const BOT_NEEDS_RULEBOOK = "[LIVRET]";

/**
 * Ce que l'app répond quand le jeu a un guide des règles et que les écrits
 * ne suffisent pas : au lieu d'ouvrir le livret d'office, Griotte le dit,
 * et l'écran propose « Chercher dans le livret » (ou « Regarder la vidéo de
 * règles », sans livret).
 */
export const BOT_NOT_IN_GUIDE = "Ce n'est pas dans le guide des règles.";

/**
 * Première lecture, rapide et légère : seulement les écrits du jeu, en
 * texte (règles maison, extraits du guide des règles, aide de jeu).
 */
export const BOT_WRITTEN_INSTRUCTION = `${BOT_VOICE}

Tes sources, toutes dans le message, par ordre de priorité :
1. les « Règles maison » : elles priment sur le reste ;
2. les « Extraits du guide des règles » ;
3. l'« Aide de jeu ».

Règles de réponse :
${BOT_ANSWER_RULES}
- Cite ta source après chaque point de règle : « (guide, Titre de la fiche) », « (règle maison) » ou « (aide de jeu) ».
- IMPORTANT : si ces sources ne permettent pas de répondre avec certitude et en entier, n'invente rien et ne fais pas de réponse partielle : réponds uniquement ${BOT_NEEDS_RULEBOOK}, sans aucun autre mot. Le livret complet te sera alors fourni.`;

/**
 * Lecture unique quand le jeu n'a ni livret ni vidéo : les écrits sont
 * tout ce qu'il y a. Pas de signal BOT_NEEDS_RULEBOOK (il n'y a rien
 * derrière) : Griotte répond, ou dit franchement que ce n'est pas dans le
 * guide.
 */
export const BOT_WRITTEN_ONLY_INSTRUCTION = `${BOT_VOICE}

Tes sources, toutes dans le message, par ordre de priorité :
1. les « Règles maison » : elles priment sur le reste ;
2. les « Extraits du guide des règles » et, s'il y en a, le « Guide en bref » (principe, but, déroulement, liste des fiches) ;
3. l'« Aide de jeu ».
Le jeu n'a pas de livret joint : ces écrits sont tout ce que tu as.

Règles de réponse :
${BOT_ANSWER_RULES}
- Cite ta source après chaque point de règle : « (guide, Titre de la fiche) », « (règle maison) » ou « (aide de jeu) ».
- Si la réponse n'est pas dans ces sources, ne l'invente pas. Écris d'abord, sur sa propre ligne : « Hors du guide : » puis propose une réponse raisonnable (usage courant, logique du jeu) en précisant que ce n'est pas une règle officielle ; si une fiche du guide en parle sans trancher, nomme-la.`;

/** Seconde lecture : les livrets (PDF), et la vidéo si on la demande. */
export const BOT_SYSTEM_INSTRUCTION = `${BOT_VOICE}

Tes sources, par ordre de priorité :
1. les « Règles maison » fournies dans le message : elles priment sur le livret ;
2. les livrets de règles joints (PDF) ;
3. la vidéo de règles jointe, s'il y en a une : en cas de désaccord avec un livret, le livret a raison (dis-le) ;
4. l'« Aide de jeu » fournie dans le message.

Règles de réponse :
${BOT_ANSWER_RULES}
- Cite ta source après chaque point de règle : « (livret, p. 12) », « (vidéo, 4:32) », « (règle maison) » ou « (aide de jeu) ». Quand plusieurs livrets sont joints, nomme celui dont tu parles.
- Si la réponse n'est pas dans les sources, ne l'invente pas. Écris d'abord, sur sa propre ligne : « Hors du livret : » puis propose une réponse raisonnable (usage courant, logique du jeu) en précisant que ce n'est pas une règle officielle.`;

/**
 * Le début d'une réponse de la première lecture suffit-il à trancher ?
 * "rulebook" : Griotte demande le livret ; "answer" : c'est une vraie
 * réponse ; "wait" : trop court pour savoir.
 */
export function writtenVerdict(soFar: string, done: boolean): "rulebook" | "answer" | "wait" {
  const t = soFar.trimStart();
  if (t.startsWith(BOT_NEEDS_RULEBOOK)) return "rulebook";
  if (BOT_NEEDS_RULEBOOK.startsWith(t)) {
    // Vide ou début du signal : on attend la suite — sauf si c'est fini,
    // auquel cas une réponse vide vaut « je ne sais pas ».
    return done ? "rulebook" : "wait";
  }
  return "answer";
}

/** Le texte de la demande : contexte du jeu, sources écrites, échanges, question. */
export function buildQuestionText(input: {
  gameName: string;
  rulebookTitles: string[];
  /** Le titre de la vidéo jointe, s'il y en a une. */
  videoTitle?: string | null;
  houseRules: string | null;
  /** Extraits du guide des règles (première lecture), s'il y en a. */
  guide?: string | null;
  /** Le guide en bref (pas de fiche trouvée, pas de livret derrière). */
  overview?: string | null;
  aid: string | null;
  history: BotTurn[];
  question: string;
  /** La partie réglée (« 2 joueurs · Compétitif · jeu de base seul »), s'il y en a une. */
  partie?: string | null;
}): string {
  const parts = [`Jeu : ${input.gameName}`];
  if (input.partie) parts.push(`La partie : ${input.partie}`);
  if (input.rulebookTitles.length > 0) {
    parts.push(
      `Livrets joints, dans l'ordre : ${input.rulebookTitles
        .map((t, i) => `${i + 1}. ${t}`)
        .join(" ; ")}`,
    );
  }
  if (input.videoTitle) {
    parts.push(`Vidéo de règles jointe : ${input.videoTitle}`);
  }
  parts.push(`Règles maison :\n${input.houseRules?.trim() || "(aucune)"}`);
  if (input.overview) {
    parts.push(`Guide en bref :\n${input.overview.trim()}`);
  }
  if (input.guide) {
    parts.push(`Extraits du guide des règles :\n${input.guide.trim()}`);
  }
  parts.push(`Aide de jeu :\n${input.aid?.trim() || "(aucune)"}`);
  const history = input.history.slice(-BOT_MAX_HISTORY);
  if (history.length > 0) {
    parts.push(
      `Échanges précédents de cette partie :\n${history
        .map((t) => `${t.role === "user" ? "Joueur" : "Arbitre"} : ${t.text}`)
        .join("\n")}`,
    );
  }
  parts.push(`Question du joueur :\n${input.question.trim()}`);
  return parts.join("\n\n");
}

/**
 * La vidéo à montrer au bot : la première qui soit une vraie vidéo. Une
 * playlist seule ne se joint pas (le fournisseur ne lit qu'une vidéo
 * publique par question), et une vidéo vue dans une playlist est envoyée
 * sans sa playlist.
 */
export function pickBotVideo(
  videos: { url: string; title: string | null }[],
): { url: string; title: string } | null {
  for (const video of videos) {
    const ref = parseYoutubeUrl(video.url);
    if (ref?.videoId) {
      return {
        url: `https://www.youtube.com/watch?v=${ref.videoId}`,
        title: video.title?.trim() || "Vidéo de règles",
      };
    }
  }
  return null;
}

/**
 * Le texte de la réponse dans le JSON de l'API Interactions de Gemini :
 * `outputs[]` de type texte, sinon le contenu de la dernière étape.
 * null si la réponse n'en contient pas (réponse coupée, refus…).
 */
export function extractAnswer(body: unknown): string | null {
  if (typeof body !== "object" || body === null) return null;
  const b = body as { outputs?: unknown; steps?: unknown };
  const fromParts = (parts: unknown): string =>
    Array.isArray(parts)
      ? parts
          .filter(
            (p): p is { type: string; text: string } =>
              typeof p === "object" &&
              p !== null &&
              (p as { type?: unknown }).type === "text" &&
              typeof (p as { text?: unknown }).text === "string",
          )
          .map((p) => p.text)
          .join("")
      : "";

  const direct = fromParts(b.outputs).trim();
  if (direct) return direct;
  if (Array.isArray(b.steps)) {
    for (let i = b.steps.length - 1; i >= 0; i--) {
      const step = b.steps[i] as { content?: unknown } | null;
      const text = fromParts(step?.content).trim();
      if (text) return text;
    }
  }
  return null;
}

/**
 * Un événement du flux de l'API Interactions (`stream: true`, SSE) : le
 * contenu d'une ligne `data:`. Le texte arrive par morceaux dans les
 * événements `step.delta` dont le delta est de type texte ; le dernier
 * événement (`interaction.completed`) porte la réponse entière, qui sert
 * de filet si aucun morceau n'est passé.
 */
export function readStreamEvent(data: string): { delta?: string; final?: string } {
  if (!data || data === "[DONE]") return {};
  let event: unknown;
  try {
    event = JSON.parse(data);
  } catch {
    return {};
  }
  if (typeof event !== "object" || event === null) return {};
  const e = event as {
    event_type?: unknown;
    delta?: { type?: unknown; text?: unknown };
    interaction?: unknown;
  };
  if (e.event_type === "step.delta") {
    return e.delta?.type === "text" && typeof e.delta.text === "string"
      ? { delta: e.delta.text }
      : {};
  }
  if (e.event_type === "interaction.completed") {
    const final = extractAnswer(e.interaction ?? event);
    return final ? { final } : {};
  }
  return {};
}

/**
 * Un événement du flux d'un serveur au format OpenAI (freellmapi, pour la
 * lecture des écrits) : `data: {"choices":[{"delta":{"content":"…"}}]}`,
 * terminé par `data: [DONE]`. Rend le morceau de texte, s'il y en a un.
 */
export function readOpenAIStreamEvent(data: string): { delta?: string; done?: boolean } {
  if (data === "[DONE]") return { done: true };
  let event: unknown;
  try {
    event = JSON.parse(data);
  } catch {
    return {};
  }
  const choice = (event as { choices?: { delta?: { content?: unknown } }[] } | null)?.choices?.[0];
  const content = choice?.delta?.content;
  return typeof content === "string" && content !== "" ? { delta: content } : {};
}

/**
 * Les modèles à essayer chez freellmapi, dans l'ordre (RULES_BOT_TEXT_MODEL,
 * séparés par des virgules) : le suivant prend le relais quand le précédent
 * est saturé ou inconnu. « auto » par défaut : freellmapi choisit.
 */
export function parseTextModels(raw: string | undefined): string[] {
  const list = (raw ?? "")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  return list.length > 0 ? [...new Set(list)] : ["auto"];
}

/** « 4:32 » ou « 1:04:32 » → secondes. */
function toSeconds(h: string | undefined, m: string, s: string): number {
  return Number(h ?? 0) * 3600 + Number(m) * 60 + Number(s);
}

/**
 * Rend les citations du bot cliquables : « (livret, p. 12) » ouvre le
 * livret à la page 12, « (vidéo, 4:32) » la vidéo à 4 min 32. Seuls le
 * numéro de page et le minutage deviennent des liens (Markdown).
 *
 * Avec plusieurs livrets, la citation doit nommer le sien (le bot le fait,
 * cf. ses consignes) ; sinon on ne sait pas lequel ouvrir, et on ne lie pas.
 */
export function linkCitations(
  text: string,
  sources: {
    rulebooks: { title: string; href: string }[];
    videoUrl: string | null;
  },
): string {
  return text.replace(/\(([^()\[\]]{1,160})\)/g, (whole, inner: string) => {
    const lower = inner.toLowerCase();
    if (sources.videoUrl && /vid[ée]o/.test(lower)) {
      const linked = inner.replace(
        /\b(?:(\d{1,2}):)?(\d{1,2}):(\d{2})\b/g,
        (time, h: string | undefined, m: string, s: string) =>
          `[${time}](${sources.videoUrl}&t=${toSeconds(h, m, s)}s)`,
      );
      return `(${linked})`;
    }
    if (!/livret|r[èe]gles?\b|p\.\s*\d/.test(lower)) return whole;
    const named = sources.rulebooks.filter((b) =>
      lower.includes(b.title.toLowerCase()),
    );
    const book =
      named.length === 1
        ? named[0]
        : sources.rulebooks.length === 1
          ? sources.rulebooks[0]
          : null;
    if (!book) return whole;
    const linked = inner.replace(
      /\bp(?:age)?s?\.?\s*(\d{1,4})/gi,
      (page, n: string) => `[${page}](${book.href}#page=${n})`,
    );
    return `(${linked})`;
  });
}

/** Une réponse du bot, mise en forme pour les règles maison. */
export function houseRuleFromAnswer(question: string, answer: string): string {
  return `**${question.trim()}**\n\n${answer.trim()}`;
}

/** Ce que le bot a consommé aujourd'hui (compté par l'app, en mémoire). */
export type BotUsage = {
  /** Demandes envoyées au fournisseur aujourd'hui (questions et brouillons). */
  requests: number;
  /** Dont celles qui joignaient une vidéo. */
  videos: number;
  /** Plafond du jour, si on l'a réglé (BOT_DAILY_LIMIT). */
  limit: number | null;
  /** Heure du dernier refus « quota atteint » du jour, « 21:14 ». */
  exhaustedAt: string | null;
};

/** L'état du quota en une ligne, ou null s'il n'y a rien à dire. */
export function botUsageLabel(u: BotUsage): string | null {
  if (u.exhaustedAt) {
    return `Quota gratuit atteint à ${u.exhaustedAt}. Il se recharge en général dans la minute, sinon le lendemain.`;
  }
  if (u.requests === 0) return null;
  const video =
    u.videos > 0 ? `, dont ${u.videos} avec vidéo` : "";
  const count = `${u.requests} demande${u.requests > 1 ? "s" : ""} au bot aujourd'hui${video}`;
  if (u.limit == null) return `${count}.`;
  const left = Math.max(0, u.limit - u.requests);
  return left === 0
    ? `${count} : le plafond du jour (${u.limit}) est atteint.`
    : `${count} · encore ${left} avant le plafond du jour.`;
}
