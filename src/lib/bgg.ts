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
import { XMLParser } from "fast-xml-parser";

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

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  parseAttributeValue: true,
  trimValues: true,
});

export type BggSearchResult = {
  bggId: number;
  name: string;
  yearPublished: number | null;
};

export type BggGameDetails = {
  bggId: number;
  name: string;
  description: string | null;
  imageUrl: string | null;
  minPlayers: number;
  maxPlayers: number;
  minPlayTime: number | null;
  maxPlayTime: number | null;
  minAge: number | null;
  complexity: number | null;
  publisher: string | null;
  designer: string | null;
};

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

// ─── Helpers ──────────────────────────────────────────────────────────────

function decodeHtmlEntities(s: string | null | undefined): string | null {
  if (!s) return null;
  return String(s)
    .replace(/&#10;/g, "\n")
    .replace(/&#13;/g, "\r")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .trim();
}

function toArray<T>(v: T | T[] | undefined): T[] {
  if (v == null) return [];
  return Array.isArray(v) ? v : [v];
}

function toNumberOrNull(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

// ─── Public API ───────────────────────────────────────────────────────────

export async function searchGames(query: string): Promise<BggSearchResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const cached = getFromCache(searchCache, trimmed);
  if (cached) return cached;

  const url = `${BGG_BASE}/search?type=boardgame&query=${encodeURIComponent(trimmed)}`;
  const xml = await fetchBgg(url);
  const parsed = parser.parse(xml) as {
    items?: {
      item?:
        | Array<Record<string, unknown>>
        | Record<string, unknown>;
    };
  };

  const items = toArray(parsed?.items?.item);
  const results: BggSearchResult[] = items.map((item) => {
    const id = toNumberOrNull((item as Record<string, unknown>)["@_id"]);
    const name = (item as { name?: { "@_value"?: string } }).name?.["@_value"];
    const year = (item as { yearpublished?: { "@_value"?: unknown } })
      .yearpublished?.["@_value"];
    return {
      bggId: id ?? 0,
      name: typeof name === "string" ? name : "",
      yearPublished: toNumberOrNull(year),
    };
  });

  const filtered = results
    .filter((r) => r.bggId > 0 && r.name.length > 0)
    .slice(0, 15);

  setCache(searchCache, trimmed, filtered);
  return filtered;
}

export async function getGameDetails(
  bggId: number,
): Promise<BggGameDetails | null> {
  if (!Number.isInteger(bggId) || bggId <= 0) return null;

  const cached = getFromCache(detailsCache, bggId);
  if (cached !== undefined) return cached;

  const url = `${BGG_BASE}/thing?id=${bggId}&stats=1`;
  const xml = await fetchBgg(url);
  const parsed = parser.parse(xml) as {
    items?: { item?: Record<string, unknown> };
  };

  const item = parsed?.items?.item;
  if (!item || typeof item !== "object") {
    setCache(detailsCache, bggId, null);
    return null;
  }

  type NameNode = { "@_type"?: string; "@_value"?: string };
  type LinkNode = { "@_type"?: string; "@_value"?: string };
  type ValueAttr = { "@_value"?: unknown };

  const names = toArray<NameNode>(item.name as NameNode | NameNode[] | undefined);
  const primary =
    names.find((n) => n["@_type"] === "primary") ?? names[0];

  const links = toArray<LinkNode>(item.link as LinkNode | LinkNode[] | undefined);
  const designer =
    links.find((l) => l["@_type"] === "boardgamedesigner")?.["@_value"] ?? null;
  const publisher =
    links.find((l) => l["@_type"] === "boardgamepublisher")?.["@_value"] ??
    null;

  const stats = item.statistics as
    | { ratings?: { averageweight?: ValueAttr } }
    | undefined;
  const weightRaw = stats?.ratings?.averageweight?.["@_value"];
  const weight = toNumberOrNull(weightRaw);
  const complexity = weight && weight > 0 ? weight : null;

  const minPlayers =
    toNumberOrNull((item.minplayers as ValueAttr | undefined)?.["@_value"]) ??
    1;
  const maxPlayers =
    toNumberOrNull((item.maxplayers as ValueAttr | undefined)?.["@_value"]) ??
    minPlayers;
  const minPlayTime = toNumberOrNull(
    (item.minplaytime as ValueAttr | undefined)?.["@_value"],
  );
  const maxPlayTime = toNumberOrNull(
    (item.maxplaytime as ValueAttr | undefined)?.["@_value"],
  );
  const minAge = toNumberOrNull(
    (item.minage as ValueAttr | undefined)?.["@_value"],
  );

  const details: BggGameDetails = {
    bggId,
    name: typeof primary?.["@_value"] === "string" ? primary["@_value"] : "",
    description: decodeHtmlEntities(item.description as string | undefined),
    imageUrl: typeof item.image === "string" ? (item.image as string) : null,
    minPlayers,
    maxPlayers: maxPlayers >= minPlayers ? maxPlayers : minPlayers,
    minPlayTime: minPlayTime && minPlayTime > 0 ? minPlayTime : null,
    maxPlayTime: maxPlayTime && maxPlayTime > 0 ? maxPlayTime : null,
    minAge: minAge && minAge > 0 ? minAge : null,
    complexity,
    publisher:
      typeof publisher === "string" && publisher.length > 0 ? publisher : null,
    designer:
      typeof designer === "string" && designer.length > 0 ? designer : null,
  };

  setCache(detailsCache, bggId, details);
  return details;
}
