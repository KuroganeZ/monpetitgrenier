// Vérifie que les mocks respectent le schéma (garde-fou : mock valide ET
// schéma cohérent) et que le lookup fonctionne.

import { describe, expect, it } from "vitest";
import { playerAidSchema } from "@/lib/validation/player-aid";
import { DUNE_IMPERIUM_AID, ROOT_AID, getPlayerAidMock } from "./mocks";

describe("player-aid mocks", () => {
  it("les mocks respectent playerAidSchema", () => {
    expect(playerAidSchema.safeParse(DUNE_IMPERIUM_AID).success).toBe(true);
    expect(playerAidSchema.safeParse(ROOT_AID).success).toBe(true);
  });

  it("getPlayerAidMock trouve par slug, null sinon", () => {
    expect(getPlayerAidMock({ slug: "root" })).toBe(ROOT_AID);
    expect(getPlayerAidMock({ slug: "inconnu" })).toBeNull();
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
  });
});
