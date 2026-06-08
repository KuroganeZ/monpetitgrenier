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
  parseDetailsXml,
  parseSearchXml,
  type BggGameDetails,
  type BggSearchResult,
} from "./bgg-parse";

// Le parsing XML pur est dans bgg-parse.ts (testable, sans réseau). Ce
// module gère le réseau, le cache et l'authentification.
export type { BggGameDetails, BggSearchResult };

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

type CacheEntry<T> = { value: T; expiresAt: number };

const searchCache = new Map<string, CacheEntry<BggSearchResult[]>>();
const detailsCache = new Map<number, CacheEntry<BggGameDetails | null>>();

function getFromCache<K, V>(
  cache: Map<K, CacheEntry<V>>,
  key: K,
): V | undefined {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt < Date.now()) {
    cache.delete(key);
    return undefined;
  }
  return entry.value;
}

function setCache<K, V>(cache: Map<K, CacheEntry<V>>, key: K, value: V): void {
  cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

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

async function fetchBgg(url: string): Promise<string> {
  const hasToken = Boolean(process.env.BGG_TOKEN?.trim());

  for (let attempt = 0; attempt <= QUEUED_MAX_RETRIES; attempt++) {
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
      if (attempt < QUEUED_MAX_RETRIES) {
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

  const cached = getFromCache(searchCache, trimmed);
  if (cached) return cached;

  const url = `${BGG_BASE}/search?type=boardgame&query=${encodeURIComponent(trimmed)}`;
  const xml = await fetchBgg(url);
  const results = parseSearchXml(xml);

  setCache(searchCache, trimmed, results);
  return results;
}

export async function getGameDetails(
  bggId: number,
): Promise<BggGameDetails | null> {
  if (!Number.isInteger(bggId) || bggId <= 0) return null;

  const cached = getFromCache(detailsCache, bggId);
  if (cached !== undefined) return cached;

  const url = `${BGG_BASE}/thing?id=${bggId}&stats=1`;
  const xml = await fetchBgg(url);
  const details = parseDetailsXml(xml, bggId);

  setCache(detailsCache, bggId, details);
  return details;
}
