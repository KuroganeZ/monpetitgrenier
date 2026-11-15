// Le bot de règles — logique pure : ses consignes, la mise en forme de la
// question, la lecture de la réponse du fournisseur.
//
// Le bot répond aux questions sur UN jeu, d'après ses livrets (PDF), les
// règles maison et l'aide de jeu. Il cite la page, et dit clairement quand
// il sort de ce cadre. Rien n'est gardé : la discussion vit dans la page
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

export type BotTurn = { role: "user" | "bot"; text: string };

/** Les consignes du bot, identiques pour tous les jeux. */
export const BOT_SYSTEM_INSTRUCTION = `Tu es l'arbitre des règles d'un jeu de société, consulté à la table pendant une partie.

Tes sources, par ordre de priorité :
1. les « Règles maison » fournies dans le message : elles priment sur le livret ;
2. les livrets de règles joints (PDF) ;
3. l'« Aide de jeu » fournie dans le message.

Règles de réponse :
- Réponds en français, même si le livret est en anglais (garde entre parenthèses le terme original d'un mot-clé du jeu quand il aide à le retrouver).
- Va droit à la réponse en une ou deux phrases, puis le détail utile en quelques lignes ou une courte liste. On te lit sur un téléphone, en pleine partie.
- Cite ta source après chaque point de règle : « (livret, p. 12) », « (règle maison) » ou « (aide de jeu) ». Quand plusieurs livrets sont joints, nomme celui dont tu parles.
- Si les sources se contredisent ou sont ambiguës, dis-le et présente les lectures possibles.
- Si la réponse n'est pas dans les sources, ne l'invente pas. Écris d'abord, sur sa propre ligne : « Hors du livret : » puis propose une réponse raisonnable (usage courant, logique du jeu) en précisant que ce n'est pas une règle officielle.
- Ne réponds qu'aux questions sur ce jeu (mise en place, règles, cas en cours de partie, lexique). Pour tout autre sujet, dis simplement que tu ne traites que les règles de ce jeu.`;

/** Le texte qui accompagne les PDF : contexte du jeu, échanges, question. */
export function buildQuestionText(input: {
  gameName: string;
  rulebookTitles: string[];
  houseRules: string | null;
  aid: string | null;
  history: BotTurn[];
  question: string;
}): string {
  const parts = [`Jeu : ${input.gameName}`];
  if (input.rulebookTitles.length > 0) {
    parts.push(
      `Livrets joints, dans l'ordre : ${input.rulebookTitles
        .map((t, i) => `${i + 1}. ${t}`)
        .join(" ; ")}`,
    );
  }
  parts.push(`Règles maison :\n${input.houseRules?.trim() || "(aucune)"}`);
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
