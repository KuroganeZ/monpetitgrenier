import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  MASCOT_STATES,
  mascotPresentation,
  mascotForRuleProof,
  type MascotState,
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

describe("Griotte Club 57", () => {
  it("affiche une tête compacte et un geste distinct à 64 px ou plus", () => {
    for (const state of Object.keys(MASCOT_STATES) as MascotState[]) {
      for (const size of [22, 32, 34, 44]) {
        expect(mascotPresentation(state, size)).toMatchObject({ sprite: "icone", alt: MASCOT_NAME });
      }
      const full = mascotPresentation(state, 64);
      expect(full.sprite).toBe(state);
      expect(full.alt).toBe(`${MASCOT_NAME} ${MASCOT_STATES[state]}`);
      expect(existsSync(join(process.cwd(), "public", full.src))).toBe(true);
    }
    expect(existsSync(join(process.cwd(), "public", mascotPresentation("accueillir", 32).src))).toBe(true);
  });

  it("ne confond pas texte de réponse et preuve structurée", () => {
    expect(mascotForRuleProof("established")).toBe("expliquer");
    expect(mascotForRuleProof("insufficient")).toBe("verifier");
    expect(mascotForRuleProof("unverified")).toBe("verifier");
  });
});
