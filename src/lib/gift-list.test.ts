import { describe, expect, it } from "vitest";
import {
  bggGameUrl,
  giftState,
  orderGifts,
  ownerGiftSummary,
  type GiftState,
} from "./gift-list";

const resa = { cookieId: "abc", name: "Marie" };

describe("giftState", () => {
  it("cache tout au propriétaire, même un jeu réservé", () => {
    expect(giftState(resa, "abc", true)).toEqual({ kind: "hidden" });
    expect(giftState(null, null, true)).toEqual({ kind: "hidden" });
  });

  it("un jeu sans réservation est libre", () => {
    expect(giftState(null, "abc", false)).toEqual({ kind: "free" });
    expect(giftState(null, null, false)).toEqual({ kind: "free" });
  });

  it("reconnaît la réservation de ce navigateur, avec le prénom", () => {
    expect(giftState(resa, "abc", false)).toEqual({ kind: "mine", name: "Marie" });
  });

  it("ne donne pas le prénom aux autres proches", () => {
    expect(giftState(resa, "xyz", false)).toEqual({ kind: "taken" });
    expect(giftState(resa, null, false)).toEqual({ kind: "taken" });
  });
});

describe("orderGifts", () => {
  const g = (id: string, state: GiftState) => ({ id, state });

  it("met mes réservations d'abord, les jeux pris à la fin", () => {
    const out = orderGifts([
      g("a", { kind: "taken" }),
      g("b", { kind: "free" }),
      g("c", { kind: "mine", name: "Marie" }),
      g("d", { kind: "free" }),
    ]);
    expect(out.map((x) => x.id)).toEqual(["c", "b", "d", "a"]);
  });

  it("garde l'ordre reçu à état égal, sans toucher à l'original", () => {
    const input = [g("a", { kind: "hidden" }), g("b", { kind: "hidden" })];
    expect(orderGifts(input).map((x) => x.id)).toEqual(["a", "b"]);
    expect(input.map((x) => x.id)).toEqual(["a", "b"]);
  });
});

describe("ownerGiftSummary", () => {
  it("dit combien, jamais lesquels", () => {
    expect(ownerGiftSummary(0, 0)).toMatch(/vide/);
    expect(ownerGiftSummary(0, 4)).toBe("Aucun jeu réservé pour l'instant.");
    expect(ownerGiftSummary(1, 4)).toBe("1 jeu réservé sur 4, sans te dire lesquels.");
    expect(ownerGiftSummary(2, 4)).toBe("2 jeux réservés sur 4, sans te dire lesquels.");
  });
});

describe("bggGameUrl", () => {
  it("pointe la fiche BGG", () => {
    expect(bggGameUrl(13)).toBe("https://boardgamegeek.com/boardgame/13");
  });
});
