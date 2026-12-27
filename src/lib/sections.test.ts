import { describe, expect, it } from "vitest";
import { SECTIONS, isSectionKey, sectionOf, visitDay } from "./sections";

describe("sectionOf", () => {
  it("range la ludothèque et ses fiches", () => {
    expect(sectionOf("/")).toBe("ludotheque");
    expect(sectionOf("/library")).toBe("ludotheque");
    expect(sectionOf("/library/abc")).toBe("fiche");
    expect(sectionOf("/library/abc", "jeu")).toBe("fiche");
    expect(sectionOf("/library/abc", "regles")).toBe("regles");
    expect(sectionOf("/library/abc", "parties")).toBe("parties-jeu");
    expect(sectionOf("/library/abc/livrets")).toBe("regles");
    expect(sectionOf("/library/abc/guide")).toBe("guide");
    expect(sectionOf("/library/abc/guide/fiche/f1")).toBe("guide");
    expect(sectionOf("/library/abc/edit")).toBe("edition");
    expect(sectionOf("/library/new/bgg/123")).toBe("ajout");
  });

  it("compte les deux modes historiques sur la vraie adresse de la collection", () => {
    expect(sectionOf("/", null, "ce-soir")).toBe("ce-soir");
    expect(sectionOf("/", null, "oublies")).toBe("oublies");
    expect(sectionOf("/library", null, "oublies")).toBe("oublies");
    expect(sectionOf("/tonight")).toBe("ce-soir");
    expect(sectionOf("/oublies")).toBe("oublies");
    expect(sectionOf("/settings", null, "ce-soir")).toBe("parametres");
    expect(sectionOf("/g/code", null, "oublies")).toBeNull();
  });

  it("sépare la gestion des soirées d'une soirée", () => {
    expect(sectionOf("/nights")).toBe("soirees");
    expect(sectionOf("/nights/new")).toBe("soirees");
    expect(sectionOf("/nights/n1/edit")).toBe("soirees");
    expect(sectionOf("/nights/n1")).toBe("soiree");
    expect(sectionOf("/nights/n1/bilan")).toBe("soiree");
  });

  it("reconnaît les pages de premier niveau", () => {
    expect(sectionOf("/parties/nouvelle")).toBe("partie");
    expect(sectionOf("/jouer")).toBe("jouer");
    expect(sectionOf("/griotte")).toBe("griotte");
    expect(sectionOf("/amis/p1")).toBe("amis");
    expect(sectionOf("/retro/2026")).toBe("retro");
    expect(sectionOf("/settings")).toBe("parametres");
  });

  it("ignore ce qui n'est pas une section", () => {
    expect(sectionOf("/login")).toBeNull();
    expect(sectionOf("/n/code")).toBeNull();
    expect(sectionOf("/library/abc/inconnu")).toBeNull();
  });

  it("ne renvoie que des clés connues", () => {
    expect(SECTIONS.every((s) => isSectionKey(s.key))).toBe(true);
    expect(isSectionKey("wishlist")).toBe(false);
  });
});

describe("visitDay", () => {
  it("compte le jour à l'heure de Paris", () => {
    // 23 h 30 UTC le 5 décembre = 0 h 30 le 6 à Paris.
    expect(visitDay(new Date("2026-12-05T23:30:00Z"))).toBe("2026-12-06");
    expect(visitDay(new Date("2026-12-06T12:00:00Z"))).toBe("2026-12-06");
  });
});
