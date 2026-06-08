// Tests unitaires du cache LRU borné + TTL.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TtlLruCache } from "./lru-cache";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("TtlLruCache", () => {
  it("stocke et relit une valeur", () => {
    const c = new TtlLruCache<string, number>({ max: 10, ttlMs: 1000 });
    c.set("a", 1);
    expect(c.get("a")).toBe(1);
    expect(c.has("a")).toBe(true);
  });

  it("retourne undefined sur un miss", () => {
    const c = new TtlLruCache<string, number>({ max: 10, ttlMs: 1000 });
    expect(c.get("absent")).toBeUndefined();
    expect(c.has("absent")).toBe(false);
  });

  it("expire les entrées après le TTL", () => {
    const c = new TtlLruCache<string, number>({ max: 10, ttlMs: 1000 });
    c.set("a", 1);
    vi.advanceTimersByTime(1001);
    expect(c.get("a")).toBeUndefined();
    expect(c.has("a")).toBe(false);
  });

  it("évince la clé la moins récemment utilisée au dépassement de max", () => {
    const c = new TtlLruCache<string, number>({ max: 2, ttlMs: 1000 });
    c.set("a", 1);
    c.set("b", 2);
    c.set("c", 3); // dépasse max → "a" (le plus ancien) évincé
    expect(c.has("a")).toBe(false);
    expect(c.get("b")).toBe(2);
    expect(c.get("c")).toBe(3);
    expect(c.size).toBe(2);
  });

  it("un get rafraîchit la récence (protège de l'éviction)", () => {
    const c = new TtlLruCache<string, number>({ max: 2, ttlMs: 1000 });
    c.set("a", 1);
    c.set("b", 2);
    c.get("a"); // "a" redevient le plus récent
    c.set("c", 3); // "b" est désormais le plus ancien → évincé
    expect(c.has("a")).toBe(true);
    expect(c.has("b")).toBe(false);
    expect(c.has("c")).toBe(true);
  });

  it("distingue une valeur null d'un miss via has()", () => {
    const c = new TtlLruCache<number, string | null>({ max: 10, ttlMs: 1000 });
    c.set(42, null);
    expect(c.has(42)).toBe(true);
    expect(c.get(42)).toBeNull();
    expect(c.has(99)).toBe(false);
  });

  it("écrase une valeur existante sans gonfler la taille", () => {
    const c = new TtlLruCache<string, number>({ max: 10, ttlMs: 1000 });
    c.set("a", 1);
    c.set("a", 2);
    expect(c.get("a")).toBe(2);
    expect(c.size).toBe(1);
  });

  it("rejette un max invalide", () => {
    expect(() => new TtlLruCache({ max: 0, ttlMs: 1000 })).toThrow();
  });
});
