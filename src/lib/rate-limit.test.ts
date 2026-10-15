// Tests unitaires du rate limiting en mémoire.
//
// L'état est au niveau module (Map partagée) → chaque test utilise des clés
// (emails) DISTINCTES pour éviter toute contamination croisée. Le temps est
// piloté par les faux timers de Vitest.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  checkRateLimit,
  clearLoginFailures,
  isLoginLocked,
  loginFailuresSize,
  rateLimitSize,
  recordLoginFailure,
} from "./rate-limit";

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

// ─── checkRateLimit ──────────────────────────────────────────────────────────

describe("checkRateLimit", () => {
  it("autorise jusqu'à la limite puis bloque", () => {
    const opts = { limit: 3, windowMs: 1000 };
    expect(checkRateLimit("k-a", opts).allowed).toBe(true);
    expect(checkRateLimit("k-a", opts).allowed).toBe(true);
    expect(checkRateLimit("k-a", opts).allowed).toBe(true);
    const blocked = checkRateLimit("k-a", opts);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterMs).toBeGreaterThan(0);
  });

  it("réautorise après expiration de la fenêtre", () => {
    const opts = { limit: 1, windowMs: 1000 };
    expect(checkRateLimit("k-b", opts).allowed).toBe(true);
    expect(checkRateLimit("k-b", opts).allowed).toBe(false);
    vi.advanceTimersByTime(1001);
    expect(checkRateLimit("k-b", opts).allowed).toBe(true);
  });

  it("isole les clés les unes des autres", () => {
    const opts = { limit: 1, windowMs: 1000 };
    expect(checkRateLimit("k-c1", opts).allowed).toBe(true);
    expect(checkRateLimit("k-c2", opts).allowed).toBe(true);
  });
});

// ─── login lockout ───────────────────────────────────────────────────────────

describe("verrouillage du login", () => {
  it("n'est pas verrouillé au départ", () => {
    expect(isLoginLocked("a@x.fr").locked).toBe(false);
  });

  it("verrouille après 5 échecs et renvoie un délai", () => {
    const email = "b@x.fr";
    for (let i = 0; i < 5; i++) recordLoginFailure(email);
    const lock = isLoginLocked(email);
    expect(lock.locked).toBe(true);
    expect(lock.retryAfterMs).toBeGreaterThan(0);
  });

  it("reste ouvert à 4 échecs (sous le seuil)", () => {
    const email = "c@x.fr";
    for (let i = 0; i < 4; i++) recordLoginFailure(email);
    expect(isLoginLocked(email).locked).toBe(false);
  });

  it("clearLoginFailures débloque immédiatement", () => {
    const email = "d@x.fr";
    for (let i = 0; i < 5; i++) recordLoginFailure(email);
    expect(isLoginLocked(email).locked).toBe(true);
    clearLoginFailures(email);
    expect(isLoginLocked(email).locked).toBe(false);
  });

  it("se réinitialise après la fenêtre de 15 min", () => {
    const email = "e@x.fr";
    for (let i = 0; i < 5; i++) recordLoginFailure(email);
    expect(isLoginLocked(email).locked).toBe(true);
    vi.advanceTimersByTime(15 * 60 * 1000 + 1);
    expect(isLoginLocked(email).locked).toBe(false);
  });

  it("normalise l'email (casse/espaces) pour la même clé", () => {
    const email = "  Fff@X.FR ";
    for (let i = 0; i < 5; i++) recordLoginFailure(email);
    expect(isLoginLocked("fff@x.fr").locked).toBe(true);
  });
});

// ─── Bornes mémoire ─────────────────────────────────────────────────────────
//
// Placés en fin de fichier : ils saturent volontairement les stockages et
// évincent les clés des tests précédents.

describe("bornes mémoire", () => {
  // Le scénario qui motivait tout : saturer la table de verrouillage pour
  // en chasser le verrou du seul compte réel, et reprendre le bruteforce.
  it("ne perd pas un verrou existant sous un flot d'emails inventés", () => {
    const vrai = "proprietaire@grenier.fr";
    clearLoginFailures(vrai);
    for (let i = 0; i < 5; i++) recordLoginFailure(vrai);
    expect(isLoginLocked(vrai).locked).toBe(true);

    for (let i = 0; i < 5_000; i++) {
      recordLoginFailure(`bruteforce-${i}@exemple.fr`);
    }

    expect(isLoginLocked(vrai).locked).toBe(true);
  });

  it("borne le nombre de comptes suivis au login", () => {
    for (let i = 0; i < 3_000; i++) {
      recordLoginFailure(`inconnu-${i}@exemple.fr`);
    }
    expect(loginFailuresSize()).toBeLessThanOrEqual(500);
  });

  it("borne le nombre de compteurs génériques suivis", () => {
    for (let i = 0; i < 20_000; i++) {
      checkRateLimit(`flood:${i}`, { limit: 5, windowMs: 60_000 });
    }
    // Sans borne, on aurait 20 000 entrées vivantes jusqu'au redémarrage.
    expect(rateLimitSize()).toBeLessThanOrEqual(5_000);
  });
});
