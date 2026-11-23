import { describe, expect, it } from "vitest";
import {
  avatarColorValue,
  currentStreak,
  initialsFor,
  isAvatarColor,
  isAvatarDie,
  isLookTaken,
  monthChampion,
  nextFreeLook,
} from "./player-look";

describe("couleurs et dés", () => {
  it("reconnaît les couleurs et les dés de la planche", () => {
    expect(isAvatarColor("moutarde")).toBe(true);
    expect(isAvatarColor("fuchsia")).toBe(false);
    expect(avatarColorValue("sable")).toBe("#e3d3b3");
    expect(avatarColorValue(null)).toBeNull();
    expect(isAvatarDie(1)).toBe(true);
    expect(isAvatarDie(20)).toBe(true);
    expect(isAvatarDie(0)).toBe(false);
    expect(isAvatarDie(21)).toBe(false);
    expect(isAvatarDie(2.5)).toBe(false);
  });
});

describe("isLookTaken", () => {
  it("compare le couple dé + couleur", () => {
    const others = [{ die: 3, color: "prune" }];
    expect(isLookTaken({ die: 3, color: "prune" }, others)).toBe(true);
    expect(isLookTaken({ die: 3, color: "sapin" }, others)).toBe(false);
    expect(isLookTaken({ die: 4, color: "prune" }, others)).toBe(false);
  });
});

describe("nextFreeLook", () => {
  it("donne le premier dé et la première couleur à un carnet vide", () => {
    expect(nextFreeLook([])).toEqual({ die: 1, color: "moutarde" });
  });

  it("prend la couleur la moins portée et un dé que personne n'a", () => {
    const look = nextFreeLook([
      { die: 1, color: "moutarde" },
      { die: 2, color: "ardoise" },
    ]);
    expect(look).toEqual({ die: 3, color: "prune" });
  });

  it("ne rend jamais un couple déjà pris, même carnet presque plein", () => {
    const used: { die: number; color: string }[] = [];
    for (let i = 0; i < 119; i++) {
      const next = nextFreeLook(used)!;
      expect(isLookTaken(next, used)).toBe(false);
      used.push(next);
    }
    expect(nextFreeLook(used)).not.toBeNull();
    used.push(nextFreeLook(used)!);
    expect(nextFreeLook(used)).toBeNull();
  });
});

describe("initialsFor", () => {
  it("donne une lettre, deux quand l'initiale est partagée", () => {
    const initials = initialsFor(["Chloé", "Marc", "Léa", "lucas"]);
    expect(initials.get("chloe")).toBe("C");
    expect(initials.get("marc")).toBe("M");
    expect(initials.get("lea")).toBe("Lé");
    expect(initials.get("lucas")).toBe("Lu");
  });

  it("garde entier un emoji ou une lettre accentuée", () => {
    expect(initialsFor(["Élodie"]).get("elodie")).toBe("É");
  });
});

describe("currentStreak", () => {
  const day = (n: number, won: boolean) => ({ won, playedAt: new Date(2026, 5, n) });

  it("compte les victoires d'affilée depuis la dernière partie", () => {
    expect(currentStreak([day(1, false), day(2, true), day(3, true), day(4, true)])).toBe(3);
    // Peu importe l'ordre d'arrivée des lignes.
    expect(currentStreak([day(4, true), day(2, true), day(3, true), day(1, true)])).toBe(4);
  });

  it("vaut zéro sous trois victoires, ou après une défaite", () => {
    expect(currentStreak([day(1, true), day(2, true)])).toBe(0);
    expect(currentStreak([day(1, true), day(2, true), day(3, true), day(4, false)])).toBe(0);
    expect(currentStreak([])).toBe(0);
  });
});

describe("monthChampion", () => {
  const now = new Date(2026, 5, 20);
  const win = (d: number, month = 5) => ({ won: true, playedAt: new Date(2026, month, d) });
  const loss = (d: number) => ({ won: false, playedAt: new Date(2026, 5, d) });

  it("couronne celui qui a le plus de victoires ce mois-ci", () => {
    expect(
      monthChampion(
        [
          { id: "lea", results: [win(2), win(9), win(15), loss(16)] },
          { id: "marc", results: [win(3), win(4, 4), win(5, 4), win(6, 4)] },
        ],
        now,
      ),
    ).toBe("lea");
  });

  it("ne couronne personne en cas d'égalité ou de victoire unique", () => {
    expect(
      monthChampion(
        [
          { id: "a", results: [win(2), win(3)] },
          { id: "b", results: [win(4), win(5)] },
        ],
        now,
      ),
    ).toBeNull();
    expect(monthChampion([{ id: "a", results: [win(2)] }], now)).toBeNull();
    expect(monthChampion([], now)).toBeNull();
  });
});
