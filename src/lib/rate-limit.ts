// Rate limiting en mémoire (RGPD-friendly : aucune IP, aucune empreinte,
// rien de persisté). L'app tourne dans un seul container → un stockage au
// niveau module, partagé entre toutes les requêtes du process, suffit. Pas
// de Redis ni de table DB (sur-ingénierie pour le besoin).
//
// Deux mécanismes distincts :
//   1. checkRateLimit : fenêtre fixe générique (compte CHAQUE appel) —
//      pour limiter le débit des mutations invité.
//   2. login* : verrouillage par compte sur ÉCHECS de connexion
//      (incrémente sur échec, remet à zéro au succès) — pour /login.
//
// Les deux étaient de simples `Map` sans borne — exactement la fuite que
// lru-cache.ts décrit dans son en-tête. Les clés sont fabriquables de
// l'extérieur : boucler sur /n/aaaa, /n/aaab… crée une entrée permanente
// par code inventé, et le process finit tué par l'OOM killer du NAS.
//
// Les deux bornes ne se traitent PAS de la même façon, et c'est le point
// important :
//
//   - Limiteur générique → éviction LRU. Inonder de clés fait sortir des
//     compteurs légitimes, donc relâche la limite pour quelqu'un d'autre.
//     Acceptable : le pire cas est qu'un invité récupère son quota.
//
//   - Verrouillage login → le vrai correctif n'est pas la borne, c'est la
//     CLÉ. Tant qu'on indexait par email fourni par l'appelant, l'attaquant
//     disposait d'un dictionnaire de clés gratuites : borner par éviction
//     lui permettait de chasser le verrou du vrai compte, et borner par
//     refus l'empêchait d'être créé. Les deux rouvraient le bruteforce.
//     Désormais on n'indexe QUE des comptes existants (cf. src/auth.ts) —
//     un email inexistant n'a aucun mot de passe à protéger. La table est
//     donc bornée par le nombre d'utilisateurs réels, c'est-à-dire un.
//     Le plafond ci-dessous n'est plus qu'une ceinture de sécurité.

import { TtlLruCache } from "@/lib/lru-cache";

// ─── 1. Limiteur générique (fenêtre fixe) ───────────────────────────────────

type Bucket = { count: number; resetAt: number };

/**
 * TTL volontairement plus long que la plus longue fenêtre utilisée : le TTL
 * du cache ne sert qu'à récupérer la mémoire, c'est `bucket.resetAt` qui
 * fait foi pour la limite. Une entrée périmée gardée un moment de trop ne
 * coûte rien ; une entrée jetée trop tôt relâcherait la limite.
 */
const buckets = new TtlLruCache<string, Bucket>({
  max: 5_000,
  ttlMs: 60 * 60 * 1000,
});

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

/** Nombre de compteurs suivis. Sert aux tests à prouver que c'est borné. */
export function rateLimitSize(): number {
  return buckets.size;
}

// ─── 2. Verrouillage du login sur échecs ────────────────────────────────────

const LOGIN_MAX_FAILURES = 5;
const LOGIN_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

type FailureEntry = { count: number; resetAt: number };

/**
 * Plafond de sécurité. Seuls des comptes EXISTANTS arrivent ici, donc la
 * valeur réelle est 1 ; ce plafond ne sert qu'à garantir que la table ne
 * peut pas grossir si un futur appelant oubliait cette règle.
 */
const LOGIN_MAX_TRACKED = 500;

const loginFailures = new Map<string, FailureEntry>();

/** Retire les entrées dont la fenêtre est écoulée. */
function purgeExpiredLoginFailures(now: number): void {
  for (const [key, entry] of loginFailures) {
    if (entry.resetAt <= now) loginFailures.delete(key);
  }
}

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

/**
 * Enregistre un échec de connexion pour cet email (étend la fenêtre).
 *
 * À n'appeler que pour un compte qui EXISTE. Pour un email inconnu, il n'y
 * a rien à verrouiller — utiliser checkRateLimit avec une clé fixe, qui
 * coûte une seule entrée quel que soit le nombre d'emails essayés.
 */
export function recordLoginFailure(email: string): void {
  const key = loginKey(email);
  const now = Date.now();
  const entry = loginFailures.get(key);

  // Compte déjà suivi et fenêtre encore ouverte : on incrémente, point.
  // Ce chemin n'ajoute jamais de clé, donc il ne peut pas être bloqué par
  // la borne — un verrou en cours ne se perd jamais.
  if (entry && entry.resetAt > now) {
    entry.count++;
    return;
  }

  if (!entry) {
    if (loginFailures.size >= LOGIN_MAX_TRACKED) {
      purgeExpiredLoginFailures(now);
    }
    // Toujours pleine après purge : on refuse la NOUVELLE clé plutôt que
    // d'évincer une existante. Évincer permettrait de chasser le verrou du
    // vrai compte en inondant d'emails bidons.
    if (loginFailures.size >= LOGIN_MAX_TRACKED) return;
  }

  loginFailures.set(key, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
}

/** Nombre de comptes suivis. Sert aux tests à prouver que c'est borné. */
export function loginFailuresSize(): number {
  return loginFailures.size;
}

/** Réinitialise le compteur d'échecs (à appeler après une connexion réussie). */
export function clearLoginFailures(email: string): void {
  loginFailures.delete(loginKey(email));
}
