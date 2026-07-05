// Vérifie que les exemples d'aides respectent le schéma (garde-fou : mock
// valide ET schéma cohérent).

import { describe, expect, it } from "vitest";
import {
  hasScoringContent,
  isPlayerAidEmpty,
  playerAidSchema,
} from "@/lib/validation/player-aid";
import { DUNE_IMPERIUM_AID, ROOT_AID } from "./mocks";

describe("player-aid mocks", () => {
  it("les mocks respectent playerAidSchema", () => {
    expect(playerAidSchema.safeParse(DUNE_IMPERIUM_AID).success).toBe(true);
    expect(playerAidSchema.safeParse(ROOT_AID).success).toBe(true);
  });

  it("le schéma rejette une catégorie d'action invalide", () => {
    const bad = { actions: [{ name: "x", category: "nope", effect: "y" }] };
    expect(playerAidSchema.safeParse(bad).success).toBe(false);
  });

  it("le schéma applique les défauts [] aux sections absentes", () => {
    const parsed = playerAidSchema.parse({ pitch: "hello" });
    expect(parsed.turnOrder).toEqual([]);
    expect(parsed.actions).toEqual([]);
    expect(parsed.faq).toEqual([]);
    expect(parsed.icons).toEqual([]);
  });

  it("isPlayerAidEmpty distingue aide vide et aide remplie", () => {
    expect(isPlayerAidEmpty(playerAidSchema.parse({}))).toBe(true);
    expect(isPlayerAidEmpty(playerAidSchema.parse({ pitch: "x" }))).toBe(true);
    expect(isPlayerAidEmpty(ROOT_AID)).toBe(false);
    expect(
      isPlayerAidEmpty(playerAidSchema.parse({ faq: [{ q: "a", a: "b" }] })),
    ).toBe(false);
  });

  it("hasScoringContent détecte un scoring vide vs rempli", () => {
    expect(hasScoringContent(undefined)).toBe(false);
    expect(
      hasScoringContent({ endConditions: [], main: "  " }),
    ).toBe(false);
    expect(
      hasScoringContent({ endConditions: [], main: "10 PV" }),
    ).toBe(true);
    expect(
      hasScoringContent({ endConditions: ["fin"], main: "" }),
    ).toBe(true);
  });
});
