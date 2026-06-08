// Cache LRU borné avec expiration (TTL).
//
// Pourquoi ? Les caches mémoire « naïfs » (un Map qui grandit indéfiniment)
// fuient : chaque clé distincte ajoute une entrée jamais évincée avant son
// TTL. Sur un process long (le serveur Next du container), ça s'accumule.
//
// Cette implémentation borne la taille (éviction LRU : la moins récemment
// utilisée part en premier) ET expire les entrées au-delà de `ttlMs`.
//
// Pas de `server-only` : module pur et testable en environnement node.
//
// Implémentation : un Map JS conserve l'ordre d'insertion. On exploite ça
// pour la récence — un `get`/`set` réinsère la clé en fin de Map, donc la
// première clé du Map est toujours la moins récemment utilisée.

type Entry<V> = { value: V; expiresAt: number };

export class TtlLruCache<K, V> {
  private readonly store = new Map<K, Entry<V>>();
  private readonly max: number;
  private readonly ttlMs: number;

  constructor(options: { max: number; ttlMs: number }) {
    if (options.max <= 0) throw new Error("TtlLruCache: max doit être > 0");
    this.max = options.max;
    this.ttlMs = options.ttlMs;
  }

  /**
   * Retourne la valeur si présente et non expirée, sinon undefined.
   * Un hit rafraîchit la récence (la clé devient la plus récente).
   * Note : une valeur stockée peut légitimement être `null` ou `undefined` ;
   * pour les distinguer d'un miss, utilise `has()`.
   */
  get(key: K): V | undefined {
    const entry = this.store.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return undefined;
    }
    // Réinsertion = déplacement en fin (plus récemment utilisé).
    this.store.delete(key);
    this.store.set(key, entry);
    return entry.value;
  }

  /** True si la clé est présente et non expirée (sans modifier la récence). */
  has(key: K): boolean {
    const entry = this.store.get(key);
    if (!entry) return false;
    if (entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return false;
    }
    return true;
  }

  /** Insère/écrase une valeur et évince la plus ancienne si on dépasse `max`. */
  set(key: K, value: V): void {
    // Supprimer d'abord pour que la réinsertion place la clé en fin.
    this.store.delete(key);
    this.store.set(key, { value, expiresAt: Date.now() + this.ttlMs });
    if (this.store.size > this.max) {
      // La première clé du Map est la moins récemment utilisée.
      const oldest = this.store.keys().next().value;
      if (oldest !== undefined) this.store.delete(oldest);
    }
  }

  /** Nombre d'entrées actuellement stockées (expirées non purgées incluses). */
  get size(): number {
    return this.store.size;
  }
}
