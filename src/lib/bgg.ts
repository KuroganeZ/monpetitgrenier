// Client BGG (BoardGameGeek) XML API v2.
//
// Doc : https://boardgamegeek.com/wiki/page/BGG_XML_API2
//
// AUTHENTIFICATION : depuis octobre 2025, BGG exige une registration d'app
// et un bearer token. Sans token, toutes les requêtes renvoient 401.
// Pour obtenir un token : https://boardgamegeek.com/using_the_xml_api
// Mettre le token dans .env sous la clé BGG_TOKEN.
//
// Si BGG_TOKEN est absent ou invalide, les fonctions throw une BggAuthError
// distinctive — la route handler peut renvoyer un code/message dédié.
//
// - Toujours appelé côté serveur (BGG ne fournit pas CORS).
// - Cache mémoire (Map) avec TTL 24h pour limiter les requêtes à BGG.
// - Le endpoint /search renvoie un résumé léger (name, year). Pour les détails
//   complets (joueurs, durée, complexité...), il faut un second appel à /thing.
// - BGG peut répondre 202 (file d'attente) sur /thing : on retry avec attente.

import "server-only";
import {
  BggInvalidUsernameError,
  parseCollectionXml,
  parseDetailsXml,
  parseDetailsXmlMany,
  parseSearchXml,
  type BggCollectionItem,
  type BggGameDetails,
  type BggSearchResult,
} from "./bgg-parse";
import { TtlLruCache } from "./lru-cache";

// Le parsing XML pur est dans bgg-parse.ts (testable, sans réseau). Ce
// module gère le réseau, le cache et l'authentification.
export type { BggCollectionItem, BggGameDetails, BggSearchResult };
export { BggInvalidUsernameError };

export class BggAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BggAuthError";
  }
}

const BGG_BASE = "https://boardgamegeek.com/xmlapi2";
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24h
const QUEUED_RETRY_DELAY_MS = 1500;
const QUEUED_MAX_RETRIES = 3;
const FETCH_TIMEOUT_MS = 10_000;

// ─── Cache ────────────────────────────────────────────────────────────────

// Caches bornés (LRU + TTL) : taille plafonnée pour éviter une croissance
// mémoire illimitée sur le process long du serveur. Les recherches sont
// nombreuses et variées (chaque frappe distincte) → plafond plus bas ;
// les détails de jeux sont moins nombreux mais consultés plus longtemps.
const searchCache = new TtlLruCache<string, BggSearchResult[]>({
  max: 200,
  ttlMs: CACHE_TTL_MS,
});
const detailsCache = new TtlLruCache<number, BggGameDetails | null>({
  max: 1000,
  ttlMs: CACHE_TTL_MS,
});

// ─── HTTP ─────────────────────────────────────────────────────────────────

function buildHeaders(): HeadersInit {
  const headers: Record<string, string> = {
    Accept: "application/xml",
    "User-Agent":
      "MonPetitGrenier/1.0 (personal board game library; +https://github.com/local)",
  };
  const token = process.env.BGG_TOKEN?.trim();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function fetchBgg(
  url: string,
  maxRetries = QUEUED_MAX_RETRIES,
): Promise<string> {
  const hasToken = Boolean(process.env.BGG_TOKEN?.trim());

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    let res: Response;
    try {
      res = await fetch(url, {
        headers: buildHeaders(),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timer);
    }
    if (res.status === 200) return res.text();
    if (res.status === 401) {
      throw new BggAuthError(
        hasToken
          ? "BGG_TOKEN invalide ou expiré."
          : "BGG_TOKEN manquant. Configure-le dans .env (voir .env.example).",
      );
    }
    if (res.status === 202) {
      // BGG met la requête en file ; on attend et on retry.
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, QUEUED_RETRY_DELAY_MS));
        continue;
      }
      throw new Error(`BGG: file d'attente trop longue (${url})`);
    }
    throw new Error(`BGG: HTTP ${res.status} sur ${url}`);
  }
  throw new Error("BGG: dépassement de retries");
}

// ─── Public API ───────────────────────────────────────────────────────────

export async function searchGames(query: string): Promise<BggSearchResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const cached = searchCache.get(trimmed);
  if (cached) return cached;

  const url = `${BGG_BASE}/search?type=boardgame&query=${encodeURIComponent(trimmed)}`;
  const xml = await fetchBgg(url);
  const results = parseSearchXml(xml);

  searchCache.set(trimmed, results);
  return results;
}

export async function getGameDetails(
  bggId: number,
): Promise<BggGameDetails | null> {
  if (!Number.isInteger(bggId) || bggId <= 0) return null;

  // has() distingue un vrai miss d'un "absent BGG" mis en cache (valeur null).
  if (detailsCache.has(bggId)) {
    return detailsCache.get(bggId) ?? null;
  }

  const url = `${BGG_BASE}/thing?id=${bggId}&stats=1`;
  const xml = await fetchBgg(url);
  const details = parseDetailsXml(xml, bggId);

  detailsCache.set(bggId, details);
  return details;
}

// Nombre d'ids par requête /thing batch. BGG accepte des listes ; on borne
// pour garder des URLs et réponses raisonnables.
const BATCH_SIZE = 20;
// La préparation d'une collection est mise en file plus longtemps qu'un
// /thing : on autorise plus de retries 202.
const COLLECTION_MAX_RETRIES = 8;

/**
 * Collection d'un utilisateur BGG (jeux possédés + wishlist, statuts).
 * excludesubtype=boardgameexpansion : l'API inclut les extensions par
 * défaut — on ne veut importer que les jeux de base (les extensions se
 * lient manuellement dans l'app).
 * Throw BggInvalidUsernameError si le pseudo est inconnu.
 */
export async function getBggCollection(
  username: string,
): Promise<BggCollectionItem[]> {
  const trimmed = username.trim();
  if (trimmed.length === 0) return [];

  const url = `${BGG_BASE}/collection?username=${encodeURIComponent(trimmed)}&excludesubtype=boardgameexpansion`;
  const xml = await fetchBgg(url, COLLECTION_MAX_RETRIES);
  return parseCollectionXml(xml);
}

/**
 * Détails complets de plusieurs jeux via /thing batché (?id=1,2,3).
 * ~ceil(N/20) requêtes au lieu de N. Ignore silencieusement les ids
 * introuvables (BGG les omet de la réponse).
 */
export async function getGameDetailsBatch(
  bggIds: number[],
): Promise<BggGameDetails[]> {
  const ids = bggIds.filter((id) => Number.isInteger(id) && id > 0);
  const out: BggGameDetails[] = [];

  for (let i = 0; i < ids.length; i += BATCH_SIZE) {
    const chunk = ids.slice(i, i + BATCH_SIZE);
    const url = `${BGG_BASE}/thing?id=${chunk.join(",")}&stats=1`;
    const xml = await fetchBgg(url);
    const parsed = parseDetailsXmlMany(xml);
    // Alimente le cache unitaire : un getGameDetails ultérieur sur un jeu
    // de la collection ne refait pas l'aller-retour BGG.
    for (const d of parsed) detailsCache.set(d.bggId, d);
    out.push(...parsed);
  }

  return out;
}
