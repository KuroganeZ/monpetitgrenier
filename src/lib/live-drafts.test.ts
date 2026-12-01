// Les parties en direct à reprendre : lecture tolérante des brouillons du
// stockage, tri, et la ligne de détails de la bannière.

import { describe, expect, it } from "vitest";
import {
  draftGameId,
  findLiveDrafts,
  liveDraftDetails,
  parseLiveDraft,
} from "./live-drafts";
import { liveDraftKey } from "./rules-guide/party-hint";

const draft = (over: Record<string, unknown> = {}) =>
  JSON.stringify({
    direction: "HIGHEST",
    lines: [
      { key: "p0", name: "Ana", score: 12 },
      { key: "p1", name: "Bob", score: 8 },
    ],
    turn: { index: 1, first: 0, round: 3 },
    startedAt: "2026-12-01T20:00:00.000Z",
    ...over,
  });

describe("draftGameId", () => {
  it("lit le jeu d'une clé de brouillon, et ignore les autres clés", () => {
    expect(draftGameId(liveDraftKey("abc"))).toBe("abc");
    expect(draftGameId("mpg-guide-epingles:/library/abc")).toBeNull();
    expect(draftGameId(liveDraftKey(""))).toBeNull();
  });
});

describe("parseLiveDraft", () => {
  it("lit le résumé d'un brouillon du compteur", () => {
    expect(parseLiveDraft(draft())).toEqual({
      lines: [{ name: "Ana" }, { name: "Bob" }],
      turn: { round: 3 },
      startedAt: "2026-12-01T20:00:00.000Z",
    });
  });

  it("refuse un brouillon absent, abîmé ou sans joueurs", () => {
    expect(parseLiveDraft(null)).toBeNull();
    expect(parseLiveDraft("{pas du json")).toBeNull();
    expect(parseLiveDraft(draft({ lines: [] }))).toBeNull();
    expect(parseLiveDraft(JSON.stringify({ direction: "HIGHEST" }))).toBeNull();
  });

  it("tolère un tour ou une heure abîmés : ils sont simplement ignorés", () => {
    const parsed = parseLiveDraft(draft({ turn: "manche 3", startedAt: 42 }));
    expect(parsed?.turn).toBeNull();
    expect(parsed?.startedAt).toBeUndefined();
    expect(parsed?.lines).toHaveLength(2);
  });

  it("tolère un ancien brouillon sans tour ni heure de début", () => {
    const parsed = parseLiveDraft(
      JSON.stringify({ direction: "LOWEST", lines: [{ key: "p0", name: "Ana", score: 0 }] }),
    );
    expect(parsed).toEqual({ lines: [{ name: "Ana" }] });
  });
});

describe("findLiveDrafts", () => {
  const known = new Set(["catan", "azul", "skyjo"]);

  it("garde les brouillons des jeux connus, le plus récent d'abord", () => {
    const found = findLiveDrafts(
      [
        [liveDraftKey("catan"), draft({ startedAt: "2026-12-01T19:00:00.000Z" })],
        ["theme", "dark"],
        [liveDraftKey("supprime"), draft()],
        [liveDraftKey("azul"), draft({ startedAt: "2026-12-01T21:00:00.000Z", turn: null })],
        [liveDraftKey("skyjo"), "abîmé"],
      ],
      known,
    );
    expect(found).toEqual([
      { gameId: "azul", players: 2, round: null, startedAt: "2026-12-01T21:00:00.000Z" },
      { gameId: "catan", players: 2, round: 3, startedAt: "2026-12-01T19:00:00.000Z" },
    ]);
  });

  it("compte les joueurs nommés, ou les lignes si personne n'a de prénom", () => {
    const lines = [{ name: "Ana" }, { name: "  " }, { name: "Bob" }];
    expect(findLiveDrafts([[liveDraftKey("catan"), draft({ lines })]], known)[0].players).toBe(2);
    const blank = [{ name: "" }, { name: "" }];
    expect(
      findLiveDrafts([[liveDraftKey("catan"), draft({ lines: blank })]], known)[0].players,
    ).toBe(2);
  });

  it("met à la fin un brouillon sans heure de début valable", () => {
    const found = findLiveDrafts(
      [
        [liveDraftKey("catan"), draft({ startedAt: "pas une date" })],
        [liveDraftKey("azul"), draft()],
      ],
      known,
    );
    expect(found.map((d) => d.gameId)).toEqual(["azul", "catan"]);
    expect(found[1].startedAt).toBeNull();
  });
});

describe("liveDraftDetails", () => {
  const now = Date.parse("2026-12-01T20:42:00.000Z");

  it("dit la manche, les joueurs et depuis quand", () => {
    expect(
      liveDraftDetails(
        { gameId: "catan", players: 4, round: 3, startedAt: "2026-12-01T20:00:00.000Z" },
        now,
      ),
    ).toBe("Manche 3 · 4 joueurs · commencée il y a 42 min");
  });

  it("ne garde que ce qu'il sait", () => {
    expect(
      liveDraftDetails({ gameId: "catan", players: 1, round: null, startedAt: null }, now),
    ).toBe("1 joueur");
  });
});
