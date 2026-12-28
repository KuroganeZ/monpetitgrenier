import { afterEach, describe, expect, it, vi } from "vitest";
import { recordChallengeProgress } from "./challenge-memory";

function memory() {
  const values = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  });
}

afterEach(() => { vi.unstubAllGlobals(); });

describe("célébrer un défi au plus une fois", () => {
  it("ne fête pas les réussites préexistantes lors d'une première visite", () => {
    memory();
    expect(recordChallengeProgress("defi-2026", 5, 5, true)).toBe(false);
    expect(recordChallengeProgress("defi-2026", 5, 5, true)).toBe(false);
  });
  it("fête seulement un changement d'état réellement observé, même si on revient", () => {
    memory();
    expect(recordChallengeProgress("defi-2026", 4, 5, false)).toBe(false);
    expect(recordChallengeProgress("defi-2026", 5, 5, true)).toBe(true);
    expect(recordChallengeProgress("defi-2026", 5, 5, true)).toBe(false);
    expect(recordChallengeProgress("defi-2026", 4, 5, false)).toBe(false);
    expect(recordChallengeProgress("defi-2026", 5, 5, true)).toBe(false);
  });
  it("autorise une nouvelle réussite l'année suivante sans répéter la précédente", () => {
    memory();
    recordChallengeProgress("defi-2026", 4, 5, false);
    expect(recordChallengeProgress("defi-2026", 5, 5, true)).toBe(true);
    recordChallengeProgress("defi-2027", 4, 5, false);
    expect(recordChallengeProgress("defi-2027", 5, 5, true)).toBe(true);
  });
  it("ne fête rien quand le stockage est indisponible", () => {
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("Unavailable"); } });
    expect(recordChallengeProgress("defi", 5, 5, true)).toBe(false);
  });
});
