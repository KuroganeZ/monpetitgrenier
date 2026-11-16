import { describe, expect, it } from "vitest";
import { BOT_MAX_HISTORY, buildQuestionText, extractAnswer, pickBotVideo } from "./rules-bot";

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
