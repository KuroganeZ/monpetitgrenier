import { describe, expect, it } from "vitest";
import {
  formatNightDate,
  formatPlayDate,
  formatSinceShort,
  formatTicketDate,
  formatTicketParts,
} from "./format-date";

describe("formatSinceShort", () => {
  const now = new Date("2026-10-15T12:00:00Z");
  const ago = (days: number) => new Date(now.getTime() - days * 86_400_000);

  it("parle en jours, puis en semaines, en mois, en années", () => {
    expect(formatSinceShort(ago(0), now)).toBe("aujourd'hui");
    expect(formatSinceShort(ago(5), now)).toBe("5 j");
    expect(formatSinceShort(ago(21), now)).toBe("3 sem.");
    expect(formatSinceShort(ago(240), now)).toBe("8 mois");
    expect(formatSinceShort(ago(400), now)).toBe("1 an");
    expect(formatSinceShort(ago(800), now)).toBe("2 ans");
  });

  it("ne renvoie pas de durée négative pour une date future", () => {
    expect(formatSinceShort(ago(-3), now)).toBe("aujourd'hui");
  });
});

describe("formatTicketDate", () => {
  it("donne le jour court et l'heure à la française, heure de Paris", () => {
    // 18 h UTC en octobre = 20 h à Paris.
    expect(formatTicketDate(new Date("2026-10-16T18:00:00Z"))).toEqual({
      day: "ven. 16",
      time: "20 h",
    });
    expect(formatTicketDate(new Date("2026-10-16T18:30:00Z")).time).toBe("20 h 30");
  });
});

describe("formatNightDate", () => {
  it("une seule majuscule, l'heure à la française", () => {
    // 18:30 UTC en octobre = 20 h 30 à Paris (heure d'été).
    expect(formatNightDate(new Date("2026-10-20T18:30:00Z"))).toBe(
      "Mardi 20 octobre à 20 h 30",
    );
  });

  it("heure ronde : « 20 h », sans minutes", () => {
    expect(formatNightDate(new Date("2026-12-05T19:00:00Z"))).toBe(
      "Samedi 5 décembre à 20 h",
    );
  });
});

describe("formatPlayDate", () => {
  it("majuscule à la première lettre seulement", () => {
    expect(formatPlayDate(new Date("2026-10-20T12:00:00Z"))).toBe(
      "Mardi 20 octobre",
    );
  });
});

describe("formatTicketParts", () => {
  it("découpe la date du billet, heure de Paris", () => {
    // 18 h 30 UTC un samedi de novembre = 19 h 30 à Paris.
    expect(formatTicketParts(new Date("2026-11-07T18:30:00Z"))).toEqual({
      weekday: "sam.",
      day: "7",
      month: "nov.",
      time: "19 h 30",
    });
  });
});
