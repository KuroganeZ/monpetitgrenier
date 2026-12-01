import { describe, expect, it } from "vitest";
import {
  BOT_MAX_HISTORY,
  BOT_NEEDS_RULEBOOK,
  botUsageLabel,
  buildQuestionText,
  extractAnswer,
  houseRuleFromAnswer,
  linkCitations,
  parseTextModels,
  pickBotVideo,
  readOpenAIStreamEvent,
  readStreamEvent,
  writtenVerdict,
} from "./rules-bot";

describe("buildQuestionText", () => {
  const base = {
    gameName: "Root",
    rulebookTitles: ["Règles", "Extension Rivière"],
    houseRules: null,
    aid: null,
    history: [],
    question: "  Combien de cartes en main ?  ",
  };

  it("donne le jeu, les livrets, puis la question", () => {
    const text = buildQuestionText(base);
    expect(text).toContain("Jeu : Root");
    expect(text).toContain("1. Règles ; 2. Extension Rivière");
    expect(text).toContain("Règles maison :\n(aucune)");
    expect(text.endsWith("Question du joueur :\nCombien de cartes en main ?")).toBe(true);
  });

  it("donne la partie réglée juste après le jeu, quand il y en a une", () => {
    const text = buildQuestionText({ ...base, partie: "2 joueurs · Compétitif · jeu de base seul" });
    expect(text.startsWith("Jeu : Root\n\nLa partie : 2 joueurs · Compétitif · jeu de base seul")).toBe(true);
    expect(buildQuestionText(base)).not.toContain("La partie");
  });

  it("joint les règles maison et les échanges précédents", () => {
    const text = buildQuestionText({
      ...base,
      houseRules: "On pioche 4 cartes.",
      history: [
        { role: "user", text: "Qui commence ?" },
        { role: "bot", text: "Le plus jeune (livret, p. 3)." },
      ],
    });
    expect(text).toContain("Règles maison :\nOn pioche 4 cartes.");
    expect(text).toContain("Joueur : Qui commence ?\nArbitre : Le plus jeune (livret, p. 3).");
  });

  it("annonce la vidéo jointe, seulement s'il y en a une", () => {
    expect(buildQuestionText(base)).not.toContain("Vidéo de règles jointe");
    expect(buildQuestionText({ ...base, videoTitle: "Root en 10 min" })).toContain(
      "Vidéo de règles jointe : Root en 10 min",
    );
  });

  it("joint les extraits du guide, seulement s'il y en a", () => {
    expect(buildQuestionText(base)).not.toContain("Extraits du guide");
    expect(buildQuestionText({ ...base, guide: "### Tour\nTrois phases." })).toContain(
      "Extraits du guide des règles :\n### Tour\nTrois phases.",
    );
  });

  it("joint le guide en bref, seulement s'il y en a un", () => {
    expect(buildQuestionText(base)).not.toContain("Guide en bref");
    expect(buildQuestionText({ ...base, overview: "But : 30 points." })).toContain(
      "Guide en bref :\nBut : 30 points.",
    );
  });

  it("ne garde que les derniers échanges", () => {
    const history = Array.from({ length: BOT_MAX_HISTORY + 4 }, (_, i) => ({
      role: "user" as const,
      text: `q${i}`,
    }));
    const text = buildQuestionText({ ...base, history });
    expect(text).not.toContain("Joueur : q3\n");
    expect(text).toContain("Joueur : q4");
  });
});

describe("pickBotVideo", () => {
  const V = "dQw4w9WgXcQ";

  it("prend la première vraie vidéo, sans sa playlist", () => {
    expect(
      pickBotVideo([
        { url: "https://www.youtube.com/playlist?list=PL1234567890abc", title: "Playlist" },
        { url: `https://youtu.be/${V}?list=PL1234567890abc`, title: " Explication " },
      ]),
    ).toEqual({ url: `https://www.youtube.com/watch?v=${V}`, title: "Explication" });
  });

  it("donne un titre par défaut", () => {
    expect(pickBotVideo([{ url: `https://www.youtube.com/watch?v=${V}`, title: null }])?.title).toBe(
      "Vidéo de règles",
    );
  });

  it("rend null sans vidéo jointe possible", () => {
    expect(pickBotVideo([])).toBeNull();
    expect(
      pickBotVideo([{ url: "https://www.youtube.com/playlist?list=PL1234567890abc", title: null }]),
    ).toBeNull();
  });
});

describe("extractAnswer", () => {
  it("lit le texte de outputs", () => {
    expect(
      extractAnswer({ outputs: [{ type: "thought", text: "…" }, { type: "text", text: " Trois. " }] }),
    ).toBe("Trois.");
  });

  it("se rabat sur la dernière étape qui porte du texte", () => {
    expect(
      extractAnswer({
        steps: [
          { content: [{ type: "text", text: "question" }] },
          { content: [{ type: "text", text: "Deux " }, { type: "text", text: "cartes." }] },
          { content: [] },
        ],
      }),
    ).toBe("Deux cartes.");
  });

  it("renvoie null sans texte", () => {
    expect(extractAnswer({ status: "incomplete", outputs: [] })).toBeNull();
    expect(extractAnswer(null)).toBeNull();
    expect(extractAnswer("oups")).toBeNull();
  });
});

describe("readStreamEvent", () => {
  it("rend le morceau de texte d'un step.delta", () => {
    expect(
      readStreamEvent('{"event_type":"step.delta","delta":{"type":"text","text":"Trois "}}'),
    ).toEqual({ delta: "Trois " });
  });

  it("ignore les pensées, les autres événements et le bruit", () => {
    expect(readStreamEvent('{"event_type":"step.delta","delta":{"type":"thought","text":"…"}}')).toEqual({});
    expect(readStreamEvent('{"event_type":"step.start"}')).toEqual({});
    expect(readStreamEvent("[DONE]")).toEqual({});
    expect(readStreamEvent("{pas du json")).toEqual({});
  });

  it("lit la réponse entière de l'événement final", () => {
    expect(
      readStreamEvent(
        '{"event_type":"interaction.completed","interaction":{"outputs":[{"type":"text","text":"Deux cartes."}]}}',
      ),
    ).toEqual({ final: "Deux cartes." });
  });
});

describe("linkCitations", () => {
  const one = { rulebooks: [{ title: "Règles", href: "/livrets/a" }], videoUrl: null };

  it("lie la page d'un livret unique", () => {
    expect(linkCitations("On pioche 2 cartes (livret, p. 12).", one)).toBe(
      "On pioche 2 cartes (livret, [p. 12](/livrets/a#page=12)).",
    );
  });

  it("lie chaque page d'une citation qui en donne plusieurs", () => {
    expect(linkCitations("(livret, p. 3 et p.7)", one)).toBe(
      "(livret, [p. 3](/livrets/a#page=3) et [p.7](/livrets/a#page=7))",
    );
  });

  it("avec plusieurs livrets, ne lie que celui que la citation nomme", () => {
    const two = {
      rulebooks: [
        { title: "Règles", href: "/livrets/a" },
        { title: "Extension Rivière", href: "/livrets/b" },
      ],
      videoUrl: null,
    };
    expect(linkCitations("(livret Extension Rivière, p. 4)", two)).toBe(
      "(livret Extension Rivière, [p. 4](/livrets/b#page=4))",
    );
    expect(linkCitations("(livret, p. 4)", two)).toBe("(livret, p. 4)");
  });

  it("lie le minutage d'une vidéo", () => {
    const video = { rulebooks: [], videoUrl: "https://www.youtube.com/watch?v=abc" };
    expect(linkCitations("(vidéo, 4:32)", video)).toBe(
      "(vidéo, [4:32](https://www.youtube.com/watch?v=abc&t=272s))",
    );
    expect(linkCitations("(vidéo, 1:02:03)", video)).toContain("&t=3723s");
  });

  it("laisse le reste du texte tranquille", () => {
    const text = "Un tour (voir plus bas) dure 2:30 environ. (règle maison) (aide de jeu)";
    expect(linkCitations(text, { ...one, videoUrl: "https://y/watch?v=a" })).toBe(text);
    expect(linkCitations("(livret, p. 12)", { rulebooks: [], videoUrl: null })).toBe("(livret, p. 12)");
  });
});

describe("houseRuleFromAnswer", () => {
  it("met la question en gras au-dessus de la réponse", () => {
    expect(houseRuleFromAnswer(" Qui commence ? ", "Le plus jeune.\n")).toBe(
      "**Qui commence ?**\n\nLe plus jeune.",
    );
  });
});

describe("botUsageLabel", () => {
  const usage = { requests: 0, videos: 0, limit: null, exhaustedAt: null };

  it("ne dit rien tant qu'on n'a rien demandé", () => {
    expect(botUsageLabel(usage)).toBeNull();
  });

  it("compte les demandes du jour, vidéos à part", () => {
    expect(botUsageLabel({ ...usage, requests: 1 })).toBe("1 demande au bot aujourd'hui.");
    expect(botUsageLabel({ ...usage, requests: 4, videos: 1 })).toBe(
      "4 demandes au bot aujourd'hui, dont 1 avec vidéo.",
    );
  });

  it("dit ce qu'il reste quand un plafond est réglé", () => {
    expect(botUsageLabel({ ...usage, requests: 4, limit: 20 })).toContain("encore 16");
    expect(botUsageLabel({ ...usage, requests: 20, limit: 20 })).toContain("est atteint");
  });

  it("signale le quota atteint", () => {
    expect(botUsageLabel({ ...usage, requests: 9, exhaustedAt: "21:14" })).toContain("21:14");
  });
});

describe("writtenVerdict", () => {
  it("repère le signal « livret » même précédé d'espaces", () => {
    expect(writtenVerdict(`  ${BOT_NEEDS_RULEBOOK}`, false)).toBe("rulebook");
    expect(writtenVerdict(`${BOT_NEEDS_RULEBOOK}\n`, true)).toBe("rulebook");
  });

  it("attend tant que le début peut encore être le signal", () => {
    expect(writtenVerdict("", false)).toBe("wait");
    expect(writtenVerdict("[LIV", false)).toBe("wait");
  });

  it("traite une réponse vide et terminée comme « livret »", () => {
    expect(writtenVerdict("  ", true)).toBe("rulebook");
  });

  it("laisse passer une vraie réponse dès les premiers caractères", () => {
    expect(writtenVerdict("Oui !", false)).toBe("answer");
    expect(writtenVerdict("[[recolter]] d'abord", false)).toBe("answer");
  });
});

describe("freellmapi (format OpenAI)", () => {
  it("lit un morceau de texte du flux, et sa fin", () => {
    expect(readOpenAIStreamEvent('{"choices":[{"delta":{"content":"Le kraken"}}]}')).toEqual({
      delta: "Le kraken",
    });
    expect(readOpenAIStreamEvent('{"choices":[{"delta":{"role":"assistant"}}]}')).toEqual({});
    expect(readOpenAIStreamEvent("[DONE]")).toEqual({ done: true });
    expect(readOpenAIStreamEvent("pas du json")).toEqual({});
  });

  it("lit la liste des modèles à essayer, « auto » par défaut", () => {
    expect(parseTextModels("gemini-3.8-flash, gpt-oss-120b ,llama-3.3-70b")).toEqual([
      "gemini-3.8-flash",
      "gpt-oss-120b",
      "llama-3.3-70b",
    ]);
    expect(parseTextModels("  ")).toEqual(["auto"]);
    expect(parseTextModels(undefined)).toEqual(["auto"]);
    expect(parseTextModels("auto,auto")).toEqual(["auto"]);
  });
});
