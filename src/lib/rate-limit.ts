// Rate limiting en mémoire (RGPD-friendly : aucune IP, aucune empreinte,
// rien de persisté). L'app tourne dans un seul container → un Map au niveau
// module, partagé entre toutes les requêtes du process, suffit. Pas de
// Redis ni de table DB (sur-ingénierie pour le besoin).
//
// Deux mécanismes distincts :
//   1. checkRateLimit : fenêtre fixe générique (compte CHAQUE appel) —
//      pour limiter le débit des mutations invité.
//   2. login* : verrouillage par compte sur ÉCHECS de connexion
//      (incrémente sur échec, remet à zéro au succès) — pour /login.

// ─── 1. Limiteur générique (fenêtre fixe) ───────────────────────────────────

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

/**
 * Limite le nombre d'appels par clé sur une fenêtre glissante (fixe).
 * Compte chaque appel. Retourne `allowed: false` une fois `limit` atteint
 * dans la fenêtre, avec le délai restant avant réinitialisation.
 */
export function checkRateLimit(
  key: string,
  options: { limit: number; windowMs: number },
): { allowed: boolean; retryAfterMs: number } {
  const now = Date.now();
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + options.windowMs });
    return { allowed: true, retryAfterMs: 0 };
  }

  if (existing.count >= options.limit) {
    return { allowed: false, retryAfterMs: existing.resetAt - now };
  }

  existing.count++;
  return { allowed: true, retryAfterMs: 0 };
}

// ─── 2. Verrouillage du login sur échecs ────────────────────────────────────

const LOGIN_MAX_FAILURES = 5;
const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

type FailureEntry = { count: number; resetAt: number };

const loginFailures = new Map<string, FailureEntry>();

/** Normalise l'email pour servir de clé stable (insensible casse/espaces). */
function loginKey(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Indique si le compte est verrouillé (trop d'échecs récents). Lecture
 * seule : n'incrémente rien. Utilisé pour afficher un message clair côté
 * formulaire avant même de tenter signIn().
 */
export function isLoginLocked(email: string): {
  locked: boolean;
  retryAfterMs: number;
} {
  const entry = loginFailures.get(loginKey(email));
  if (!entry) return { locked: false, retryAfterMs: 0 };
  const now = Date.now();
  if (entry.resetAt <= now) return { locked: false, retryAfterMs: 0 };
  if (entry.count >= LOGIN_MAX_FAILURES) {
    return { locked: true, retryAfterMs: entry.resetAt - now };
  }
  return { locked: false, retryAfterMs: 0 };
}

/** Enregistre un échec de connexion pour cet email (étend la fenêtre). */
export function recordLoginFailure(email: string): void {
  const key = loginKey(email);
  const now = Date.now();
  const entry = loginFailures.get(key);
  if (!entry || entry.resetAt <= now) {
    loginFailures.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    entry.count++;
  }
}

/** Réinitialise le compteur d'échecs (à appeler après une connexion réussie). */
export function clearLoginFailures(email: string): void {
  loginFailures.delete(loginKey(email));
}
