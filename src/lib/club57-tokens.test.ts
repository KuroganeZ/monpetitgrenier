import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PWA_COLORS } from "./pwa-art";

// Teste les valeurs réellement compilées depuis globals.css, sans
// recopier une deuxième palette dans les composants de l'interface.
const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

const themeNames = ["light", "dark"] as const;
type ThemeName = (typeof themeNames)[number];

function token(theme: ThemeName, role: string): string {
  const match = css.match(new RegExp(`--club57-${theme}-${role}:\\s*(#[0-9a-f]{6});`, "i"));
  if (!match) throw new Error(`Jeton introuvable : ${theme} ${role}`);
  return match[1].toLowerCase();
}

/** Luminance relative et contraste (WCAG 2.1). */
function luminance(hex: string) {
  const srgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = srgb.map((c) => c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

describe("Club 57 : jetons sémantiques", () => {
  for (const theme of themeNames) {
    for (const surface of ["bg", "card", "ticket", "selected"]) {
      it(`${theme}/${surface} : textes à 4,5:1 et contrôles à 3:1`, () => {
        for (const role of ["text", "muted", "action", "success", "danger"]) {
          expect(contrast(token(theme, surface), token(theme, role)), role).toBeGreaterThanOrEqual(4.5);
        }
        for (const role of ["control", "focus"]) {
          expect(contrast(token(theme, surface), token(theme, role)), role).toBeGreaterThanOrEqual(3);
        }
      });
    }
    it(`${theme} : texte sur actions pleines`, () => {
      for (const role of ["action", "success"]) {
        expect(contrast(token(theme, role), token(theme, "card")), role).toBeGreaterThanOrEqual(4.5);
      }
    });
  }

  it("papier durable : encre et accent restent ceux du jour", () => {
    for (const role of ["text", "muted", "action", "success"]) {
      expect(contrast(token("light", "card"), token("light", role))).toBeGreaterThanOrEqual(4.5);
    }
    expect(css).toContain("--paper-accent: var(--club57-light-action)");
    expect(css).toContain("--paper-success: var(--club57-light-success)");
  });

  it("synchronise les couleurs du favicon SVG avec le jour", () => {
    const svg = readFileSync(new URL("../app/icon.svg", import.meta.url), "utf8");
    expect(svg).toContain(`fill="${token("light", "action")}"`);
    expect(svg).toContain(`fill="${token("light", "bg")}"`);
  });

  it("synchronise les couleurs PWA, manifeste et barre navigateur", () => {
    expect(PWA_COLORS).toEqual({
      paper: token("light", "bg"),
      card: token("light", "card"),
      accent: token("light", "selected"),
      text: token("light", "text"),
      muted: token("light", "muted"),
      ink: token("dark", "bg"),
      vermillon: token("light", "action"),
      vermillonDark: token("dark", "action"),
    });
  });
});
