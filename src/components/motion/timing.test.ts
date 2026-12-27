import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MOTION_MS, MOTION_SECONDS, prefersReducedMotion } from "./timing";
import { LAYOUT_SPRING, PILL_SPRING, POP_SPRING, INSTANT } from "./springs";

const css = readFileSync(new URL("../../app/globals.css", import.meta.url), "utf8");

describe("Club 57 : contrat des durées", () => {
  it("partage la même échelle CSS et JavaScript", () => {
    expect(MOTION_MS).toEqual({ press: 100, menu: 170, panel: 220, confirm: 300 });
    for (const [key, value] of Object.entries(MOTION_MS)) {
      expect(css).toContain(`--motion-${key}: ${value}ms;`);
      expect(css).toContain(`--motion-${key}: 0ms;`);
      expect(MOTION_SECONDS[key as keyof typeof MOTION_SECONDS]).toBe(value / 1000);
    }
  });
  it("ne laisse pas un ressort non borné gouverner la navigation ou une confirmation", () => {
    expect(LAYOUT_SPRING).toMatchObject({ type: "tween", duration: 0.22 });
    expect(PILL_SPRING).toMatchObject({ type: "tween", duration: 0.17 });
    expect(POP_SPRING).toMatchObject({ type: "tween", duration: 0.3 });
    expect(INSTANT).toEqual({ duration: 0, delay: 0 });
  });
  it("n'interroge pas matchMedia pendant le rendu serveur", () => {
    expect(prefersReducedMotion()).toBe(false);
  });
});
