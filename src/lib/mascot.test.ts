import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  botAnswerMood,
  MASCOT_MOODS,
  MASCOT_NAME,
  mascotAlt,
  mascotImage,
  type MascotMood,
} from "./mascot";

describe("mascotte", () => {
  it("a une image pour chaque humeur", () => {
    for (const mood of Object.keys(MASCOT_MOODS) as MascotMood[]) {
      const file = join(process.cwd(), "public", mascotImage(mood));
      expect(existsSync(file), `${mood} : ${file}`).toBe(true);
    }
  });

  it("décrit l'image avec son prénom", () => {
    expect(mascotAlt("loupe")).toBe(`${MASCOT_NAME} cherche à la loupe`);
  });
});

describe("botAnswerMood", () => {
  it("réfléchit quand la réponse sort du livret", () => {
    expect(botAnswerMood("Hors du livret : en général, on rejoue le tour.")).toBe("reflexion");
    expect(botAnswerMood("C'est écrit.\n\nhors du livret : usage courant.")).toBe("reflexion");
    expect(botAnswerMood("Hors du guide : en général, on rejoue le tour.")).toBe("reflexion");
  });

  it("montre du doigt quand c'est dans le livret", () => {
    expect(botAnswerMood("On pioche 2 cartes (livret, p. 12).")).toBe("cool");
  });
});
