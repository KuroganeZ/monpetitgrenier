import { describe, expect, it } from "vitest";
import {
  buildAidDraftText,
  draftHasCard,
  mergeAidDraft,
  parseAidDraft,
  replaceAidCard,
} from "./aid-draft";
import { playerAidSchema, type PlayerAid } from "./validation/player-aid";

const aid = (input: unknown = {}): PlayerAid => playerAidSchema.parse(input);

describe("buildAidDraftText", () => {
  it("nomme le jeu et numérote les documents", () => {
    const text = buildAidDraftText({
      gameName: "Azul",
      sourceTitles: ["Règles", "Extension"],
    });
    expect(text).toContain("Jeu : Azul");
    expect(text).toContain("1. Règles ; 2. Extension");
  });
});

describe("buildAidDraftText (une fiche)", () => {
  it("ne demande que la fiche voulue", () => {
    const text = buildAidDraftText({
      gameName: "Azul",
      sourceTitles: ["Règles"],
      card: "fiche-score",
    });
    expect(text).toContain("UNIQUEMENT la fiche « Score (scoring) »");
  });
});

describe("parseAidDraft", () => {
  it("lit un objet JSON nu", () => {
    const draft = parseAidDraft('{"pitch":"Pose des tuiles","faq":[{"q":"Q","a":"R"}]}');
    expect(draft?.pitch).toBe("Pose des tuiles");
    expect(draft?.faq).toEqual([{ q: "Q", a: "R" }]);
    expect(draft?.setup).toEqual([]);
  });

  it("lit un JSON entouré d'un bloc de code et d'une phrase", () => {
    const draft = parseAidDraft('Voici l\'aide :\n```json\n{"objective":"Marquer"}\n```\nBonne partie !');
    expect(draft?.objective).toBe("Marquer");
  });

  it("retire les null mis à la place de champs omis", () => {
    const draft = parseAidDraft(
      '{"pitch":null,"setup":[{"title":"Mélanger","detail":null}],"scoring":null}',
    );
    expect(draft).not.toBeNull();
    expect(draft?.pitch).toBeUndefined();
    expect(draft?.setup).toEqual([{ title: "Mélanger" }]);
  });

  it("ramène une catégorie d'action inconnue à « principale »", () => {
    const draft = parseAidDraft(
      '{"actions":[{"name":"Piocher","category":"main","effect":"Prends une carte"},{"name":"Parer","category":"reaction","effect":"Annule"}]}',
    );
    expect(draft?.actions.map((a) => a.category)).toEqual(["principale", "reaction"]);
  });

  it("ne garde que les pages plausibles des fiches connues", () => {
    const draft = parseAidDraft(
      '{"pages":{"fiche-tour":5,"fiche-score":0,"fiche-actions":"7","autre":3,"fiche-lexique":2.5}}',
    );
    expect(draft?.pages).toEqual({ "fiche-tour": 5 });
  });

  it.each(["", "Je ne peux pas lire ce livret.", "{pas du json}", '{"setup":"oups"}'])(
    "rend null pour %j",
    (text) => expect(parseAidDraft(text)).toBeNull(),
  );
});

describe("mergeAidDraft", () => {
  const draft = aid({
    pitch: "Brouillon",
    objective: "But du brouillon",
    explain: { win: "Gagner", turn: "Jouer" },
    setup: [{ title: "Installer" }],
    faq: [{ q: "Q", a: "R" }],
    scoring: { endConditions: ["Fin"], main: "Compter" },
    pages: { "fiche-tour": 5, "fiche-score": 9 },
  });

  it("remplit une aide vide avec tout le brouillon", () => {
    const { aid: merged, cards } = mergeAidDraft(aid(), draft);
    expect(merged.pitch).toBe("Brouillon");
    expect(merged.explain).toMatchObject({ win: "Gagner", turn: "Jouer" });
    expect(merged.setup).toEqual([{ title: "Installer" }]);
    expect(merged.scoring?.main).toBe("Compter");
    expect(merged.pages).toEqual({ "fiche-tour": 5, "fiche-score": 9 });
    expect(cards.sort()).toEqual([
      "fiche-expliquer",
      "fiche-mise-en-place",
      "fiche-questions",
      "fiche-score",
    ]);
  });

  it("n'écrase jamais ce qui est déjà saisi", () => {
    const current = aid({
      pitch: "Le mien",
      explain: { win: "Ma version" },
      setup: [{ title: "Ma mise en place" }],
      scoring: { endConditions: [], main: "Mon décompte" },
      pages: { "fiche-tour": 12 },
    });
    const { aid: merged, cards } = mergeAidDraft(current, draft);
    expect(merged.pitch).toBe("Le mien");
    expect(merged.explain?.win).toBe("Ma version");
    expect(merged.explain?.turn).toBe("Jouer");
    expect(merged.setup).toEqual([{ title: "Ma mise en place" }]);
    expect(merged.scoring?.main).toBe("Mon décompte");
    expect(merged.pages).toEqual({ "fiche-tour": 12, "fiche-score": 9 });
    // objective et turn (fiche Expliquer), faq.
    expect(cards.sort()).toEqual(["fiche-expliquer", "fiche-questions"]);
  });

  it("ne touche aucune fiche quand le brouillon n'apporte rien", () => {
    expect(mergeAidDraft(draft, draft).cards).toEqual([]);
    expect(mergeAidDraft(aid({ pitch: "Seul" }), aid()).cards).toEqual([]);
  });

  it("traite un champ fait d'espaces comme vide", () => {
    const { aid: merged } = mergeAidDraft(aid({ pitch: "   " }), draft);
    expect(merged.pitch).toBe("Brouillon");
  });
});

describe("replaceAidCard", () => {
  const current = aid({
    pitch: "Le mien",
    setup: [{ title: "Ma mise en place" }],
    scoring: { endConditions: [], main: "Mon décompte" },
    pages: { "fiche-score": 4, "fiche-tour": 2 },
  });
  const draft = aid({
    pitch: "Autre",
    setup: [{ title: "Autre mise en place" }],
    scoring: { endConditions: ["Fin"], main: "Nouveau décompte" },
    pages: { "fiche-score": 9 },
  });

  it("remplace la fiche demandée, et elle seule", () => {
    const next = replaceAidCard(current, draft, "fiche-score");
    expect(next.scoring?.main).toBe("Nouveau décompte");
    expect(next.pitch).toBe("Le mien");
    expect(next.setup).toEqual([{ title: "Ma mise en place" }]);
    expect(next.pages).toEqual({ "fiche-score": 9, "fiche-tour": 2 });
  });

  it("dit si le brouillon contient la fiche", () => {
    expect(draftHasCard(draft, "fiche-score")).toBe(true);
    expect(draftHasCard(draft, "fiche-expliquer")).toBe(true);
    expect(draftHasCard(draft, "fiche-lexique")).toBe(false);
  });
});
